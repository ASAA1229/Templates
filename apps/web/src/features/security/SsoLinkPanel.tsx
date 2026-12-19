import { Link2, Unlink } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useSearchParams } from "react-router";
import { ErrorState, Field, LoadingState } from "@/components/common";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
} from "@/components/ui";
import { ApiError, api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useResource } from "@/lib/hooks";

const RESULTS: Record<string, { tone: "success" | "danger"; text: string }> = {
  linked: {
    tone: "success",
    text: "Single sign-on is linked. Sign in with it on your phone or desktop to reach this same account.",
  },
  "link-conflict": {
    tone: "danger",
    text: "That sign-in identity is already linked to another account. Ask the owner to unlink it there first.",
  },
  "link-failed": { tone: "danger", text: "Linking did not finish. Sign in again here if needed, then retry." },
};

/**
 * Links the signed-in account to its single sign-on identity (for example a Google account through Auth0), so the
 * same identity opens the same account and data on every device. Accounts are never linked by email for owners and
 * administrators; this explicit, password-confirmed step is how they link.
 */
export function SsoLinkPanel() {
  const { owner } = useAuth();
  const status = useResource<{ enabled: boolean; linked: boolean }>("/auth/sso/link");
  const [params, setParams] = useSearchParams();
  const result = RESULTS[params.get("sso") ?? ""];
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  async function startLink(event: FormEvent) {
    event.preventDefault();
    setErrors({});
    setBusy(true);
    try {
      const { url } = await api<{ url: string }>("/auth/sso/link", {
        method: "POST",
        body: { password, ...(code.trim() ? { code: code.trim() } : {}) },
      });
      window.location.assign(url);
    } catch (caught) {
      setErrors(
        caught instanceof ApiError
          ? { ...caught.fields, _: caught.message }
          : { _: "Could not start single sign-on linking." },
      );
      setPassword("");
      setCode("");
      setBusy(false);
    }
  }

  async function unlink() {
    setErrors({});
    setBusy(true);
    try {
      await api("/auth/sso/link", { method: "DELETE" });
      if (params.has("sso")) setParams({});
      status.reload();
    } catch (caught) {
      setErrors({ _: caught instanceof ApiError ? caught.message : "Could not remove the link." });
    } finally {
      setBusy(false);
    }
  }

  if (status.state === "ready" && !status.data.enabled && !result) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Single sign-on</CardTitle>
        <CardDescription>
          Link your sign-in identity once, then use &ldquo;Sign in with single sign-on&rdquo; on any device to open this
          same account.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {result && <Alert tone={result.tone}>{result.text}</Alert>}
        {errors._ && <Alert tone="danger">{errors._}</Alert>}
        {status.state === "loading" && <LoadingState label="Loading single sign-on status" rows={1} />}
        {status.state === "error" && <ErrorState error={status.error} onRetry={status.reload} />}
        {status.state === "ready" && status.data.linked && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Badge tone="success">Linked</Badge>
            <Button variant="outline" size="sm" disabled={busy} onClick={() => void unlink()}>
              <Unlink aria-hidden="true" /> Remove link
            </Button>
          </div>
        )}
        {status.state === "ready" && status.data.enabled && !status.data.linked && (
          <form noValidate onSubmit={startLink} className="space-y-4" aria-label="Link single sign-on">
            <Field label="Current password" error={errors.password}>
              <Input
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </Field>
            {owner?.mfaEnabled && (
              <Field label="Authenticator or recovery code" error={errors.code}>
                <Input
                  autoComplete="one-time-code"
                  value={code}
                  onChange={(event) => setCode(event.target.value)}
                  required
                />
              </Field>
            )}
            <Button type="submit" disabled={busy || !password} aria-busy={busy}>
              <Link2 aria-hidden="true" /> {busy ? "Opening sign-in…" : "Link single sign-on"}
            </Button>
            <p className="text-xs text-muted-foreground">
              You confirm your password first, then sign in with your identity provider. Only this account is linked.
            </p>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
