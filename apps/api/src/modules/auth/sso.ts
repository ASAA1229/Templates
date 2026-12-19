import type { CookieOptions, Request, Response, Router } from "express";
import { z } from "zod";
import type { AppContext } from "../../context.js";
import { AppError, notFound, validationFailed } from "../../lib/errors.js";
import { verifyPassword } from "../../lib/password.js";
import { hashToken, newSessionToken } from "../../lib/tokens.js";
import { DbRateLimiter } from "../../middleware/rate-limit.js";
import { audit } from "../audit/audit.service.js";
import { requireOwner, startSession } from "./auth.js";
import { verifySecondFactor } from "./mfa.js";
import { OidcSso, SsoError, hasControlChars, readOidcConfig } from "./oidc.js";
import { authorize } from "./policy.js";

/**
 * Optional single sign-on (disabled unless TEMPLATES_OIDC_ISSUER / _CLIENT_ID / _CLIENT_SECRET are set).
 *
 * Security model: SSO signs in EXISTING, active local accounts only. The account is matched by an explicit
 * subject link (Owner.ssoSubject) or, when the subject is not linked anywhere, by the provider's VERIFIED
 * email (never for OWNER/ADMIN accounts, which the owner links explicitly). It never provisions users and never reads roles from the token: roles stay with Templates. An
 * account with MFA enabled still has to pass the existing TOTP/recovery-code step. Local login is untouched.
 *
 * Self-link: a signed-in member can link their own provider identity (POST /sso/link). They re-enter their password
 * (and MFA code when enabled) first, so a stolen session cookie alone cannot attach an attacker's identity. The
 * callback then links the provider subject to that account only, and the same provider account signs in to the same
 * data on every device. OWNER/ADMIN accounts are still never linked by email.
 */
const STATE_COOKIE = "asaa_sso_state";
const MFA_COOKIE = "asaa_sso_mfa";
const COOKIE_PATH = "/api/auth/sso";
const STEP_TTL_MS = 10 * 60_000;
const MFA_TTL_MS = 5 * 60_000;
const MAX_MFA_TICKETS = 200;
const MAX_LINK_INTENTS = 200;

interface Options {
  /** Test seam: a ready client instead of reading the environment. */
  client?: OidcSso;
}

export function registerSsoRoutes(router: Router, ctx: AppContext, options: Options = {}) {
  const config = options.client ? undefined : readOidcConfig(ctx.config, ctx.config.WEB_ORIGIN);
  const sso = options.client ?? (config ? new OidcSso(config) : undefined);
  const ipLimiter = new DbRateLimiter(ctx, "sso-ip", 30, 15 * 60_000);
  const mfaLimiter = new DbRateLimiter(ctx, "sso-mfa", 8, 15 * 60_000);
  const mfaTickets = new Map<string, { ownerId: string; expiresAt: number }>();
  const linkLimiter = new DbRateLimiter(ctx, "sso-link", 8, 15 * 60_000);
  /** Pending self-link flows keyed by OIDC state: the session that started the link and its owner. */
  const linkIntents = new Map<string, { ownerId: string; sessionId: string; expiresAt: number }>();

  const cookie = (maxAge: number, sameSite: "lax" | "strict"): CookieOptions => ({
    httpOnly: true,
    sameSite,
    secure: ctx.config.COOKIE_SECURE,
    path: COOKIE_PATH,
    maxAge,
  });
  const clear = (res: Response, name: string, sameSite: "lax" | "strict") =>
    res.clearCookie(name, { httpOnly: true, sameSite, secure: ctx.config.COOKIE_SECURE, path: COOKIE_PATH });
  const fail = async (req: Request, res: Response, reason: string, targetId?: string) => {
    await audit(ctx, req, {
      action: "auth.sso.login",
      outcome: "FAILURE",
      ...(targetId ? { targetType: "owner", targetId } : {}),
      metadata: { reason },
    });
    clear(res, STATE_COOKIE, "lax");
    res.redirect(302, "/login?sso=failed");
  };
  const failLink = async (req: Request, res: Response, reason: string, ownerId: string, result = "failed") => {
    await audit(ctx, req, {
      action: "auth.sso.link",
      outcome: "FAILURE",
      targetType: "owner",
      targetId: ownerId,
      metadata: { reason, via: "self" },
    });
    clear(res, STATE_COOKIE, "lax");
    res.redirect(302, `/security?sso=link-${result}`);
  };

  router.get("/sso/status", (_req, res) => {
    res.json({ enabled: Boolean(sso) });
  });

  router.get("/sso/login", async (req, res, next) => {
    try {
      if (!sso) throw notFound("Single sign-on is not enabled.");
      if ((await ipLimiter.consume(req.ip ?? "unknown")) > 0)
        throw new AppError(429, "RATE_LIMITED", "Too many sign-in attempts. Try again later.");
      let begun: { url: string; state: string };
      try {
        begun = await sso.beginLogin();
      } catch (error) {
        if (error instanceof SsoError) {
          await audit(ctx, req, { action: "auth.sso.login", outcome: "FAILURE", metadata: { reason: error.code } });
          return res.redirect(302, "/login?sso=unavailable");
        }
        throw error;
      }
      res.cookie(STATE_COOKIE, begun.state, cookie(STEP_TTL_MS, "lax"));
      res.redirect(302, begun.url);
    } catch (error) {
      next(error);
    }
  });

  router.get("/sso/callback", async (req, res, next) => {
    try {
      if (!sso) throw notFound("Single sign-on is not enabled.");
      if ((await ipLimiter.consume(req.ip ?? "unknown")) > 0)
        throw new AppError(429, "RATE_LIMITED", "Too many sign-in attempts. Try again later.");
      const code = typeof req.query.code === "string" ? req.query.code : "";
      const state = typeof req.query.state === "string" ? req.query.state : "";
      const bound = req.cookies?.[STATE_COOKIE] as string | undefined;
      const intent = state ? linkIntents.get(state) : undefined;
      if (intent) linkIntents.delete(state);
      // The state must come back in the same browser that started the login (login CSRF defence).
      if (typeof req.query.error === "string" || !state || !bound || bound !== state) {
        const reason = typeof req.query.error === "string" ? "provider_denied" : "state_mismatch";
        return intent ? await failLink(req, res, reason, intent.ownerId) : await fail(req, res, reason);
      }
      let identity;
      try {
        identity = await sso.completeLogin(code, state);
      } catch (error) {
        if (error instanceof SsoError)
          return intent ? await failLink(req, res, error.code, intent.ownerId) : await fail(req, res, error.code);
        throw error;
      }
      if (intent) return await completeLink(req, res, intent, identity.sub);
      // Explicit subject link first; otherwise a verified email, but only when the account is not linked to another subject.
      let owner = await ctx.prisma.owner.findUnique({ where: { ssoSubject: identity.sub } });
      let via = "subject_link";
      if (!owner && identity.verifiedEmail) {
        const byEmail = await ctx.prisma.owner.findUnique({ where: { email: identity.verifiedEmail } });
        if (byEmail && !byEmail.ssoSubject && (byEmail.role === "OWNER" || byEmail.role === "ADMIN")) {
          // Privileged accounts are never linked by email: the owner must link them via PUT /members/:id/sso-subject (E3:D5.16).
          return await fail(req, res, "privileged_email_link_refused", byEmail.id);
        } else if (byEmail && !byEmail.ssoSubject) {
          owner = byEmail;
          via = "verified_email";
        } else if (byEmail) {
          return await fail(req, res, "linked_to_other_subject", byEmail.id);
        }
      }
      if (!owner || !owner.isActive)
        return await fail(req, res, owner ? "inactive_account" : "no_local_account", owner?.id);
      clear(res, STATE_COOKIE, "lax");
      if (owner.mfaEnabledAt) {
        // Same second factor as local sign-in: hold a short-lived, single-use ticket until the code is verified.
        const now = ctx.now().getTime();
        for (const [key, entry] of mfaTickets) if (entry.expiresAt <= now) mfaTickets.delete(key);
        while (mfaTickets.size >= MAX_MFA_TICKETS) {
          const oldest = mfaTickets.keys().next().value;
          if (oldest === undefined) break;
          mfaTickets.delete(oldest);
        }
        const { token, tokenHash } = newSessionToken();
        mfaTickets.set(tokenHash, { ownerId: owner.id, expiresAt: now + MFA_TTL_MS });
        res.cookie(MFA_COOKIE, token, cookie(MFA_TTL_MS, "strict"));
        await audit(ctx, req, {
          action: "auth.sso.login",
          outcome: "DENIED",
          targetType: "owner",
          targetId: owner.id,
          metadata: { reason: "mfa_required", via },
        });
        return res.redirect(302, "/login?sso=mfa");
      }
      await startSession(ctx, req, res, owner, "auth.sso.login", { via });
      res.redirect(302, "/");
    } catch (error) {
      next(error);
    }
  });

  router.post("/sso/mfa", async (req, res, next) => {
    try {
      if (!sso) throw notFound("Single sign-on is not enabled.");
      const input = z.object({ code: z.string().trim().min(6).max(32) }).safeParse(req.body);
      const token = req.cookies?.[MFA_COOKIE] as string | undefined;
      const ticket = token && token.length <= 100 ? mfaTickets.get(hashToken(token)) : undefined;
      if (!input.success) throw validationFailed({ code: "Enter the code from your authenticator app." });
      if (!ticket || ticket.expiresAt <= ctx.now().getTime()) {
        clear(res, MFA_COOKIE, "strict");
        throw new AppError(401, "UNAUTHENTICATED", "Single sign-in expired. Start again.");
      }
      const retryAfter = Math.max(
        await mfaLimiter.consume(ticket.ownerId),
        await ipLimiter.consume(req.ip ?? "unknown"),
      );
      if (retryAfter > 0) {
        res.setHeader("retry-after", String(retryAfter));
        throw new AppError(429, "RATE_LIMITED", "Too many attempts. Try again later.");
      }
      const owner = await ctx.prisma.owner.findUnique({ where: { id: ticket.ownerId } });
      if (!owner || !owner.isActive || !owner.mfaEnabledAt) {
        mfaTickets.delete(hashToken(token!));
        throw new AppError(401, "UNAUTHENTICATED", "Single sign-in expired. Start again.");
      }
      if (!(await verifySecondFactor(ctx, owner, input.data.code))) {
        await audit(ctx, req, {
          action: "auth.sso.login",
          outcome: "FAILURE",
          targetType: "owner",
          targetId: owner.id,
          metadata: { reason: "invalid_mfa_code" },
        });
        throw new AppError(401, "UNAUTHENTICATED", "Invalid verification code.");
      }
      mfaTickets.delete(hashToken(token!));
      clear(res, MFA_COOKIE, "strict");
      await mfaLimiter.reset(owner.id);
      await startSession(ctx, req, res, owner, "auth.sso.login", { via: "mfa" });
      res.json({ owner: req.owner });
    } catch (error) {
      next(error);
    }
  });

  /** Finishes a self-link: the starting session must still be valid, and the subject must not belong to anyone else. */
  async function completeLink(
    req: Request,
    res: Response,
    intent: { ownerId: string; sessionId: string; expiresAt: number },
    subject: string,
  ) {
    const now = ctx.now();
    if (intent.expiresAt <= now.getTime()) return failLink(req, res, "link_expired", intent.ownerId);
    const session = await ctx.prisma.session.findUnique({ where: { id: intent.sessionId }, include: { owner: true } });
    if (
      !session ||
      session.ownerId !== intent.ownerId ||
      session.revokedAt ||
      session.expiresAt <= now ||
      !session.owner.isActive
    )
      return failLink(req, res, "session_ended", intent.ownerId);
    const holder = await ctx.prisma.owner.findUnique({ where: { ssoSubject: subject } });
    if (holder && holder.id !== intent.ownerId)
      return failLink(req, res, "linked_to_other_account", intent.ownerId, "conflict");
    try {
      await ctx.prisma.owner.update({ where: { id: intent.ownerId }, data: { ssoSubject: subject } });
    } catch (error) {
      if (error && typeof error === "object" && "code" in error && error.code === "P2002")
        return failLink(req, res, "linked_to_other_account", intent.ownerId, "conflict");
      throw error;
    }
    await audit(ctx, req, {
      action: "auth.sso.link",
      outcome: "SUCCESS",
      targetType: "owner",
      targetId: intent.ownerId,
      metadata: { via: "self", relinked: Boolean(session.owner.ssoSubject && session.owner.ssoSubject !== subject) },
    });
    clear(res, STATE_COOKIE, "lax");
    res.redirect(302, "/security?sso=linked");
  }

  /** Whether single sign-on is on and whether the signed-in account is linked to a provider identity. */
  router.get("/sso/link", requireOwner(), async (req, res, next) => {
    try {
      const owner = await ctx.prisma.owner.findUnique({ where: { id: req.owner!.id }, select: { ssoSubject: true } });
      res.json({ enabled: Boolean(sso), linked: Boolean(owner?.ssoSubject) });
    } catch (error) {
      next(error);
    }
  });

  /** Starts a self-link after re-checking the password (and MFA code); answers with the provider URL to open. */
  router.post("/sso/link", requireOwner(), async (req, res, next) => {
    try {
      if (!sso) throw notFound("Single sign-on is not enabled.");
      const input = z
        .object({ password: z.string().min(1).max(256), code: z.string().trim().max(32).optional() })
        .safeParse(req.body);
      if (!input.success) throw validationFailed({ password: "Enter your current password." });
      const ownerId = req.owner!.id;
      const retryAfter = Math.max(await linkLimiter.consume(ownerId), await ipLimiter.consume(req.ip ?? "unknown"));
      if (retryAfter > 0) {
        res.setHeader("retry-after", String(retryAfter));
        throw new AppError(429, "RATE_LIMITED", "Too many attempts. Try again later.");
      }
      const owner = await ctx.prisma.owner.findUnique({ where: { id: ownerId } });
      if (!owner) throw notFound("Account not found.");
      const passwordOk = await verifyPassword(input.data.password, owner.passwordHash);
      const factorOk = !owner.mfaEnabledAt || (await verifySecondFactor(ctx, owner, input.data.code));
      if (!passwordOk || !factorOk) {
        await audit(ctx, req, {
          action: "auth.sso.link",
          outcome: "FAILURE",
          targetType: "owner",
          targetId: ownerId,
          metadata: { reason: passwordOk ? "invalid_mfa_code" : "invalid_password", via: "self" },
        });
        // 400, not 401: a wrong password here must not end the signed-in session in the web app.
        throw validationFailed(
          owner.mfaEnabledAt
            ? { password: "Check your password and authenticator code.", code: "Check your authenticator code." }
            : { password: "That password is not correct." },
          "Confirm it is you to link single sign-on.",
        );
      }
      await linkLimiter.reset(ownerId);
      let begun: { url: string; state: string };
      try {
        begun = await sso.beginLogin();
      } catch (error) {
        if (error instanceof SsoError)
          throw new AppError(503, "UNAVAILABLE", "Single sign-on is currently unavailable.");
        throw error;
      }
      const now = ctx.now().getTime();
      for (const [key, entry] of linkIntents) if (entry.expiresAt <= now) linkIntents.delete(key);
      while (linkIntents.size >= MAX_LINK_INTENTS) {
        const oldest = linkIntents.keys().next().value;
        if (oldest === undefined) break;
        linkIntents.delete(oldest);
      }
      linkIntents.set(begun.state, { ownerId, sessionId: req.sessionId!, expiresAt: now + STEP_TTL_MS });
      res.cookie(STATE_COOKIE, begun.state, cookie(STEP_TTL_MS, "lax"));
      res.json({ url: begun.url });
    } catch (error) {
      next(error);
    }
  });

  /** Removes the signed-in account's own provider link. Local sign-in keeps working. */
  router.delete("/sso/link", requireOwner(), async (req, res, next) => {
    try {
      await ctx.prisma.owner.update({ where: { id: req.owner!.id }, data: { ssoSubject: null } });
      await audit(ctx, req, {
        action: "auth.sso.unlink",
        outcome: "SUCCESS",
        targetType: "owner",
        targetId: req.owner!.id,
        metadata: { via: "self" },
      });
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  });

  /** Explicit subject link. Only the owner may (re)link privileged accounts, so an administrator cannot hijack them. */
  router.put("/members/:id/sso-subject", requireOwner(), authorize(ctx, "identity:manage"), async (req, res, next) => {
    try {
      const input = z
        .object({
          subject: z
            .string()
            .trim()
            .min(1)
            .max(255)
            .refine((value) => !hasControlChars(value))
            .nullable(),
        })
        .safeParse(req.body);
      if (!input.success)
        throw validationFailed({ subject: "Provide the identity provider subject, or null to unlink." });
      const id = String(req.params.id);
      const target = await ctx.prisma.owner.findUnique({ where: { id } });
      if (!target) throw notFound("Member not found.");
      if ((target.role === "OWNER" || target.role === "ADMIN") && req.owner!.role !== "OWNER") {
        throw new AppError(403, "FORBIDDEN", "Only the owner can link single sign-on for privileged accounts.");
      }
      try {
        await ctx.prisma.owner.update({ where: { id }, data: { ssoSubject: input.data.subject } });
      } catch (error) {
        if (error && typeof error === "object" && "code" in error && error.code === "P2002") {
          throw new AppError(409, "CONFLICT", "That subject is already linked to another account.");
        }
        throw error;
      }
      await audit(ctx, req, {
        action: input.data.subject ? "auth.sso.link" : "auth.sso.unlink",
        outcome: "SUCCESS",
        targetType: "owner",
        targetId: id,
      });
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  });
}
