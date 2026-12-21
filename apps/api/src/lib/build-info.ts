import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** apps/api, from both src/lib (tsx) and dist/lib (compiled). */
const API_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

let cachedVersion: string | undefined;

/** Version from apps/api/package.json; "0.0.0" when it cannot be read. */
export function apiVersion(): string {
  if (cachedVersion) return cachedVersion;
  try {
    const parsed = JSON.parse(readFileSync(path.join(API_ROOT, "package.json"), "utf8")) as { version?: unknown };
    cachedVersion = typeof parsed.version === "string" ? parsed.version.slice(0, 64) : "0.0.0";
  } catch {
    cachedVersion = "0.0.0";
  }
  return cachedVersion;
}

/**
 * Deployed commit SHA (7-40 hex chars), or null. BUILD_COMMIT (set by our own build pipeline) wins;
 * otherwise RENDER_GIT_COMMIT, which Render sets at runtime for the commit being deployed.
 */
export function buildCommit(env: NodeJS.ProcessEnv = process.env): string | null {
  for (const raw of [env.BUILD_COMMIT, env.RENDER_GIT_COMMIT]) {
    const value = raw?.trim().toLowerCase();
    if (value && /^[0-9a-f]{7,40}$/.test(value)) return value;
  }
  return null;
}
