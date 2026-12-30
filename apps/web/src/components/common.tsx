import { AlertTriangle, Inbox, Loader2, RefreshCw } from "lucide-react";
import { useId, type ReactElement, type ReactNode } from "react";
import { cloneElement } from "react";
import { Link } from "react-router";
import { isWakingError, type ApiError } from "@/lib/api";
import { Alert, Badge, Button, Label, Skeleton } from "@/components/ui";
import { humanize } from "@/lib/utils";

export function PageHeader({
  title,
  description,
  breadcrumbs = [],
  actions,
}: {
  title: string;
  description?: string;
  breadcrumbs?: { label: string; to?: string }[];
  actions?: ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {breadcrumbs.length > 0 && (
          <nav aria-label="Breadcrumb" className="mb-1 text-sm text-muted-foreground">
            <ol className="flex flex-wrap items-center gap-1">
              {breadcrumbs.map((crumb, index) => (
                <li key={crumb.label} className="flex items-center gap-1">
                  {index > 0 && <span aria-hidden="true">/</span>}
                  {crumb.to ? (
                    <Link className="hover:text-foreground hover:underline" to={crumb.to}>
                      {crumb.label}
                    </Link>
                  ) : (
                    <span aria-current="page">{crumb.label}</span>
                  )}
                </li>
              ))}
            </ol>
          </nav>
        )}
        <h1 className="text-2xl [overflow-wrap:anywhere] font-semibold tracking-tight">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

export function LoadingState({ label = "Loading", rows = 3 }: { label?: string; rows?: number }) {
  return (
    <div role="status" aria-live="polite" className="space-y-3">
      <span className="sr-only">{label}…</span>
      {Array.from({ length: rows }, (_, index) => (
        <Skeleton key={index} className="h-16 w-full" />
      ))}
    </div>
  );
}

export function EmptyState({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed px-6 py-12 text-center">
      <Inbox aria-hidden="true" className="mb-3 size-8 text-muted-foreground" />
      <h2 className="text-base font-semibold">{title}</h2>
      <p className="mt-1 max-w-md text-sm text-muted-foreground">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: ApiError; onRetry?: () => void }) {
  return (
    <Alert
      tone={isWakingError(error) ? "warning" : "danger"}
      className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
    >
      <span className="flex items-start gap-2">
        <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        <span>
          {error.message}
          {error.requestId && <span className="block text-xs opacity-80">Reference: {error.requestId}</span>}
        </span>
      </span>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry}>
          <RefreshCw aria-hidden="true" /> Try again
        </Button>
      )}
    </Alert>
  );
}

/**
 * Shown while the API has not answered yet (a sleeping free-tier server takes up to about a minute to start).
 * Checks are retried automatically; once they are used up, the person can try again by hand.
 */
export function WakingState({ gaveUp, onRetry }: { gaveUp: boolean; onRetry: () => void }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center gap-3 rounded-xl border px-6 py-10 text-center"
    >
      {gaveUp ? (
        <AlertTriangle aria-hidden="true" className="size-8 text-muted-foreground" />
      ) : (
        <Loader2 aria-hidden="true" className="size-8 animate-spin text-muted-foreground motion-reduce:animate-none" />
      )}
      <h2 className="text-base font-semibold">{gaveUp ? "The server is still starting" : "Waking the server"}</h2>
      <p className="max-w-sm text-sm text-muted-foreground">
        {gaveUp
          ? "It has not answered yet. Check your connection, then try again."
          : "The server sleeps when nobody has used it for a while. Starting it can take up to a minute; your data is safe and this page continues on its own."}
      </p>
      <Button variant="outline" size="sm" onClick={onRetry}>
        <RefreshCw aria-hidden="true" /> Try again
      </Button>
    </div>
  );
}

/** Label, hint and error wired to the control through ids and aria attributes. */
export function Field({
  label,
  error,
  hint,
  children,
}: {
  label: string;
  error?: string;
  hint?: string;
  children: ReactElement<Record<string, unknown>>;
}) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {cloneElement(children, {
        id,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": [hintId, errorId].filter(Boolean).join(" ") || undefined,
      })}
      {hint && (
        <p id={hintId} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-xs font-medium text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

const STATUS_TONES: Record<string, "neutral" | "info" | "success" | "warning" | "danger"> = {
  PLANNING: "neutral",
  ACTIVE: "info",
  ON_HOLD: "warning",
  COMPLETED: "success",
  DRAFT: "neutral",
  READY: "info",
  IN_DEVELOPMENT: "info",
  DEVELOPED: "info",
  BUILT: "info",
  TESTED: "success",
  RELEASED: "success",
  DEPRECATED: "warning",
  RETIRED: "neutral",
  UNTRUSTED: "danger",
  UNDER_REVIEW: "warning",
  TRUSTED: "success",
  SUCCESS: "success",
  FAILURE: "danger",
  DENIED: "warning",
  PASSED: "success",
  FAILED: "danger",
  PLANNED: "neutral",
  SUCCEEDED: "success",
  PENDING: "info",
};

export function StatusBadge({ value }: { value: string }) {
  return <Badge tone={STATUS_TONES[value] ?? "neutral"}>{humanize(value)}</Badge>;
}
