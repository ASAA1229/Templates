import {
  bumpSatisfies,
  classifyBreakingChanges,
  compareSemver,
  createReleaseSchema,
  deprecateReleaseSchema,
  releaseCompareQuerySchema,
  releaseListQuerySchema,
  releaseNoteSchema,
  rollbackReleaseSchema,
  type TemplateReleaseView,
} from "@asaa/contracts";
import { Prisma, type TemplateRelease } from "@prisma/client";
import { Router, type Request } from "express";
import type { AppContext } from "../../context.js";
import { certifyTemplate } from "../../certification/certify.js";
import { conflict, forbidden, notEligible, notFound, validationFailed } from "../../lib/errors.js";
import { audit } from "../audit/audit.service.js";
import { authorize } from "../auth/policy.js";
import type { GenerationService } from "./generation.service.js";
import { isUsable } from "./library.js";
import { diffManifests } from "./release-diff.js";

/**
 * Template release lifecycle (RG-06): DRAFT -> IN_REVIEW -> APPROVED -> RELEASED (immutable) -> DEPRECATED.
 * Approval needs a different person than the author unless the platform OWNER acts.
 * Released rows are additionally protected by a database trigger.
 */
export function releaseView(row: TemplateRelease): TemplateReleaseView {
  const iso = (value: Date | null) => value?.toISOString() ?? null;
  return {
    id: row.id,
    templateId: row.templateId,
    version: row.version,
    status: row.status,
    contentDigest: row.contentDigest,
    notes: row.notes,
    reviewNote: row.reviewNote,
    createdById: row.createdById,
    submittedById: row.submittedById,
    approvedById: row.approvedById,
    releasedById: row.releasedById,
    createdAt: row.createdAt.toISOString(),
    submittedAt: iso(row.submittedAt),
    approvedAt: iso(row.approvedAt),
    releasedAt: iso(row.releasedAt),
    deprecatedAt: iso(row.deprecatedAt),
    deprecationReason: row.deprecationReason,
    replacedByVersion: row.replacedByVersion,
    rowVersion: row.rowVersion,
  };
}

const UUID = /^[0-9a-f-]{36}$/i;

export function releasesRouter(ctx: AppContext, service: GenerationService): Router {
  const router = Router();
  const prisma = ctx.prisma;

  async function load(id: string): Promise<TemplateRelease> {
    if (!UUID.test(id)) throw notFound("Release");
    const row = await prisma.templateRelease.findUnique({ where: { id } });
    if (!row) throw notFound("Release");
    return row;
  }

  async function transition(
    req: Request,
    id: string,
    from: TemplateRelease["status"],
    data: Prisma.TemplateReleaseUncheckedUpdateManyInput,
    action: string,
    metadata: Record<string, unknown> = {},
  ) {
    const current = await load(id);
    const result = await prisma.templateRelease.updateMany({
      where: { id, status: from },
      data: { ...data, rowVersion: { increment: 1 } },
    });
    if (result.count !== 1) {
      throw conflict(`This release is ${current.status}; it must be ${from} for this step.`);
    }
    const row = await load(id);
    await audit(ctx, req, {
      action: `template.release.${action}`,
      outcome: "SUCCESS",
      targetType: "template_release",
      targetId: id,
      metadata: { templateId: row.templateId, version: row.version, ...metadata },
    });
    return row;
  }

  /** Author and approver must differ unless the platform OWNER acts (single-owner installations). */
  function requireSecondPerson(req: Request, row: TemplateRelease) {
    const actor = req.owner!;
    if (actor.role !== "OWNER" && (row.createdById === actor.id || row.submittedById === actor.id)) {
      throw forbidden();
    }
  }

  async function currentContent(row: TemplateRelease) {
    const template = await service.library.get(row.templateId, row.version);
    if (!template || !isUsable(template)) throw notEligible("The template content is missing or invalid.");
    if (template.digest !== row.contentDigest) {
      throw conflict("The template content changed since this draft was created. Create a new version.");
    }
    return template;
  }

  /**
   * Versioning rule (TPL-VER-04): a new version must be a large enough semantic-version step from the nearest
   * lower published version. Breaking manifest changes need a major bump; added inputs, files or dependencies
   * need at least a minor bump.
   */
  async function requireCompatibleBump(templateId: string, version: string, manifest: unknown) {
    const published = await prisma.templateRelease.findMany({
      where: { templateId, status: { in: ["RELEASED", "DEPRECATED"] } },
      select: { version: true, manifest: true },
    });
    const previous = published
      .filter((row) => compareSemver(row.version, version) < 0)
      .sort((a, b) => compareSemver(b.version, a.version))[0];
    if (!previous) return;
    const { breaking, requiredBump } = classifyBreakingChanges(previous.manifest, manifest);
    if (!bumpSatisfies(previous.version, version, requiredBump)) {
      const why = breaking.length ? `: ${breaking.slice(0, 5).join("; ")}` : "";
      throw validationFailed(
        { version: `Changes since ${previous.version} need a ${requiredBump} version bump${why}.`.slice(0, 500) },
        `${templateId}@${version} is not a compatible version step from ${previous.version}.`,
      );
    }
  }

  router.get("/", authorize(ctx, "template:read"), async (req, res, next) => {
    try {
      const query = releaseListQuerySchema.parse(req.query);
      const rows = await prisma.templateRelease.findMany({
        where: {
          ...(query.templateId ? { templateId: query.templateId } : {}),
          ...(query.status ? { status: query.status } : {}),
        },
        orderBy: [{ templateId: "asc" }, { createdAt: "desc" }],
        take: 200,
      });
      res.json({ releases: rows.map(releaseView) });
    } catch (error) {
      next(error);
    }
  });

  router.post("/", authorize(ctx, "template:submit"), async (req, res, next) => {
    try {
      const input = createReleaseSchema.parse(req.body);
      const template = await service.library.get(input.templateId, input.version);
      if (!template) throw notFound("Template version");
      if (!isUsable(template)) {
        throw notEligible(`This template content is invalid: ${template.problems.slice(0, 3).join(" ")}`);
      }
      if (template.manifest.kind !== "template") throw notEligible("Only templates (not starters) are released.");
      const report = certifyTemplate(template, null);
      const failing = report.checks.filter((check) => check.status === "fail" && check.id !== "integrity");
      if (failing.length > 0) {
        throw validationFailed(
          {
            version: failing
              .map((check) => `${check.id}: ${check.detail}`)
              .join(" | ")
              .slice(0, 500),
          },
          "The package failed certification checks.",
        );
      }
      await requireCompatibleBump(input.templateId, input.version, template.rawManifest);
      const row = await prisma.templateRelease
        .create({
          data: {
            templateId: input.templateId,
            version: input.version,
            contentDigest: template.digest,
            manifest: template.rawManifest as Prisma.InputJsonValue,
            notes: input.notes,
            createdById: req.owner!.id,
            createdAt: ctx.now(),
          },
        })
        .catch((error: unknown) => {
          if (error && typeof error === "object" && "code" in error && error.code === "P2002") {
            throw conflict(`${input.templateId}@${input.version} already has a release record.`);
          }
          throw error;
        });
      await audit(ctx, req, {
        action: "template.release.draft",
        outcome: "SUCCESS",
        targetType: "template_release",
        targetId: row.id,
        metadata: { templateId: row.templateId, version: row.version, digest: row.contentDigest },
      });
      res.status(201).json({ release: releaseView(row) });
    } catch (error) {
      next(error);
    }
  });

  /** Compare two recorded versions of one template (manifest snapshots from the release ledger). */
  router.get("/compare", authorize(ctx, "template:read"), async (req, res, next) => {
    try {
      const query = releaseCompareQuerySchema.safeParse(req.query);
      if (!query.success) {
        throw validationFailed({ templateId: "Provide templateId, from and to (semantic versions)." });
      }
      const { templateId, from, to } = query.data;
      const rows = await prisma.templateRelease.findMany({
        where: { templateId, version: { in: [from, to] } },
      });
      const before = rows.find((row) => row.version === from);
      const after = rows.find((row) => row.version === to);
      if (!before || !after) throw notFound("Release");
      const view = (row: TemplateRelease) => ({
        version: row.version,
        status: row.status,
        contentDigest: row.contentDigest,
      });
      res.json({
        comparison: {
          templateId,
          from: view(before),
          to: view(after),
          changes: diffManifests(before.manifest, after.manifest),
          ...classifyBreakingChanges(before.manifest, after.manifest),
        },
      });
    } catch (error) {
      next(error);
    }
  });

  router.get("/:id", authorize(ctx, "template:read"), async (req, res, next) => {
    try {
      res.json({ release: releaseView(await load(String(req.params.id))) });
    } catch (error) {
      next(error);
    }
  });

  router.post("/:id/submit", authorize(ctx, "template:submit"), async (req, res, next) => {
    try {
      const row = await load(String(req.params.id));
      await currentContent(row);
      const updated = await transition(
        req,
        row.id,
        "DRAFT",
        { status: "IN_REVIEW", submittedAt: ctx.now(), submittedById: req.owner!.id },
        "submit",
      );
      res.json({ release: releaseView(updated) });
    } catch (error) {
      next(error);
    }
  });

  router.post("/:id/reject", authorize(ctx, "template:approve"), async (req, res, next) => {
    try {
      const { note } = releaseNoteSchema.parse(req.body);
      if (!note) throw validationFailed({ note: "Explain what must change." });
      const row = await load(String(req.params.id));
      const updated = await transition(
        req,
        row.id,
        "IN_REVIEW",
        { status: "DRAFT", reviewNote: note, submittedAt: null, submittedById: null },
        "reject",
      );
      res.json({ release: releaseView(updated) });
    } catch (error) {
      next(error);
    }
  });

  router.post("/:id/approve", authorize(ctx, "template:approve"), async (req, res, next) => {
    try {
      const { note } = releaseNoteSchema.parse(req.body);
      const row = await load(String(req.params.id));
      requireSecondPerson(req, row);
      await currentContent(row);
      const updated = await transition(
        req,
        row.id,
        "IN_REVIEW",
        { status: "APPROVED", approvedAt: ctx.now(), approvedById: req.owner!.id, reviewNote: note },
        "approve",
      );
      res.json({ release: releaseView(updated) });
    } catch (error) {
      next(error);
    }
  });

  router.post("/:id/release", authorize(ctx, "template:approve"), async (req, res, next) => {
    try {
      const row = await load(String(req.params.id));
      if (row.status !== "APPROVED") throw conflict(`This release is ${row.status}; it must be APPROVED to release.`);
      const template = await currentContent(row);
      const manifest = template.manifest;
      const { item } = await service.publish(
        req,
        template,
        {
          title: manifest.title,
          description: manifest.description,
          kind: "TEMPLATE",
          category: manifest.category,
          technologies: manifest.technologies.map((tech) => tech.name.toLowerCase()).slice(0, 20),
          version: manifest.version,
          license: manifest.license.spdx,
          ownership: manifest.provenance.maintainer,
          dependencies: manifest.dependencies,
          sourceType: "AUTHORED",
          sourceReference: manifest.provenance.repository ?? `template-library/${row.templateId}/${row.version}`,
          contentRef: row.templateId,
          contentDigest: template.digest,
          trustStatus: "TRUSTED",
          lifecycle: "ACTIVE",
        },
        row.id,
      );
      res.json({ release: releaseView(await load(row.id)), item: { id: item.id, version: item.version } });
    } catch (error) {
      next(error);
    }
  });

  router.post("/:id/deprecate", authorize(ctx, "template:approve"), async (req, res, next) => {
    try {
      const input = deprecateReleaseSchema.parse(req.body);
      const row = await load(String(req.params.id));
      if (input.replacedByVersion) {
        const replacement = await prisma.templateRelease.findUnique({
          where: { templateId_version: { templateId: row.templateId, version: input.replacedByVersion } },
        });
        if (!replacement || replacement.status !== "RELEASED") {
          throw validationFailed({ replacedByVersion: "The replacement must be a released version of this template." });
        }
      }
      const updated = await transition(
        req,
        row.id,
        "RELEASED",
        {
          status: "DEPRECATED",
          deprecatedAt: ctx.now(),
          deprecationReason: input.reason,
          replacedByVersion: input.replacedByVersion ?? null,
        },
        "deprecate",
        { reason: input.reason },
      );
      await prisma.catalogItem.updateMany({
        where: { slug: row.templateId, version: row.version, sourceType: "AUTHORED" },
        data: { lifecycle: "DEPRECATED", rowVersion: { increment: 1 } },
      });
      res.json({ release: releaseView(updated) });
    } catch (error) {
      next(error);
    }
  });

  /**
   * Release rollback (TPL-PUB-05): the current release is deprecated (pointing at the version rolled back to) and
   * the catalog item is moved back to an earlier released version whose library content still matches its
   * ledger digest, in one transaction. Projects already generated keep working; new generations use the target.
   */
  router.post("/:id/rollback", authorize(ctx, "template:approve"), async (req, res, next) => {
    try {
      const input = rollbackReleaseSchema.parse(req.body);
      const row = await load(String(req.params.id));
      if (row.status !== "RELEASED")
        throw conflict(`This release is ${row.status}; only a RELEASED version can be rolled back.`);
      if (compareSemver(input.toVersion, row.version) >= 0) {
        throw validationFailed({ toVersion: "Roll back to an earlier version than the current release." });
      }
      const target = await prisma.templateRelease.findUnique({
        where: { templateId_version: { templateId: row.templateId, version: input.toVersion } },
      });
      if (!target || target.status !== "RELEASED") {
        throw validationFailed({ toVersion: "The rollback target must be a released, non-deprecated version." });
      }
      const content = await service.library.get(target.templateId, target.version);
      if (!content || !isUsable(content) || content.digest !== target.contentDigest) {
        throw notEligible(
          `${target.templateId}@${target.version} content is missing or differs from its release record.`,
        );
      }
      const item = await prisma.catalogItem.findUnique({ where: { slug: row.templateId } });
      if (!item || item.sourceType !== "AUTHORED" || item.version !== row.version) {
        throw conflict(`The catalog does not currently serve ${row.templateId}@${row.version}; nothing to roll back.`);
      }
      const now = ctx.now();
      const [updated] = await prisma.$transaction(async (tx) => {
        const moved = await tx.templateRelease.updateMany({
          where: { id: row.id, status: "RELEASED" },
          data: {
            status: "DEPRECATED",
            deprecatedAt: now,
            deprecationReason: `Rolled back to ${target.version}: ${input.reason}`.slice(0, 500),
            replacedByVersion: target.version,
            rowVersion: { increment: 1 },
          },
        });
        if (moved.count !== 1) throw conflict("This release changed while rolling back. Reload and try again.");
        const pointed = await tx.catalogItem.updateMany({
          where: { id: item.id, version: row.version, rowVersion: item.rowVersion },
          data: {
            version: target.version,
            contentDigest: target.contentDigest,
            lifecycle: "ACTIVE",
            trustStatus: "TRUSTED",
            rowVersion: { increment: 1 },
          },
        });
        if (pointed.count !== 1) throw conflict("The catalog item changed while rolling back. Reload and try again.");
        return [await tx.templateRelease.findUniqueOrThrow({ where: { id: row.id } })];
      });
      await audit(ctx, req, {
        action: "template.release.rollback",
        outcome: "SUCCESS",
        targetType: "template_release",
        targetId: row.id,
        metadata: {
          templateId: row.templateId,
          from: row.version,
          to: target.version,
          catalogItemId: item.id,
          reason: input.reason,
        },
      });
      res.json({ release: releaseView(updated), item: { id: item.id, version: target.version } });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
