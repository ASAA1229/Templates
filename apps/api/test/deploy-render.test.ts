import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * TPL-O04: static validation of deploy/free-tier/render.yaml against Render's documented free-tier constraints
 * (free web service, Docker runtime, no persistent disk, single instance, health check, secrets never inline).
 * Nothing is deployed; deploying needs the owner's Render account.
 */
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const text = readFileSync(path.join(ROOT, "deploy/free-tier/render.yaml"), "utf8");
const lines = text.split(String.fromCharCode(10));

function scalar(key: string): string | undefined {
  const line = lines.find((l) => l.trim().replace(/^- /, "").startsWith(`${key}:`));
  return line?.split(":").slice(1).join(":").split("#")[0]!.trim().replace(/^"|"$/g, "");
}

/** Env var entries as { key, value?, sync?, generateValue? }. */
function envVars() {
  const out: Record<string, { value?: string; sync?: string; generateValue?: string }> = {};
  let current: string | null = null;
  for (const raw of lines) {
    const line = raw.split(" #")[0]!;
    const keyMatch = line.match(/^\s*- key:\s*(.+)$/);
    if (keyMatch) {
      current = keyMatch[1]!.trim();
      out[current] = {};
    } else if (current) {
      const prop = line.match(/^\s+(value|sync|generateValue):\s*(.+)$/);
      if (prop) out[current]![prop[1] as "value"] = prop[2]!.trim().replace(/^"|"$/g, "");
    }
  }
  return out;
}

describe("render.yaml free-tier static validation", () => {
  it("declares exactly one free Docker web service built from the repository Dockerfile", () => {
    expect(lines.filter((l) => l.trim().startsWith("- type:"))).toHaveLength(1);
    expect(scalar("type")).toBe("web");
    expect(scalar("plan")).toBe("free");
    expect(scalar("runtime")).toBe("docker");
    expect(existsSync(path.join(ROOT, scalar("dockerfilePath")!))).toBe(true);
    expect(scalar("dockerContext")).toBe(".");
  });

  it("uses nothing that is paid or unsupported on the free plan", () => {
    for (const forbidden of [
      "disk:",
      "numInstances",
      "autoscaling",
      "type: pserv",
      "type: worker",
      "type: cron",
      "databases:",
    ])
      expect(text.includes(forbidden), forbidden).toBe(false);
    expect(text).not.toMatch(/plan:\s*(starter|standard|pro)/);
  });

  it("points the health check at a route that exists and keeps secrets out of the file", () => {
    const health = scalar("healthCheckPath")!;
    expect(health).toBe("/api/health/ready");
    const app = readFileSync(path.join(ROOT, "apps/api/src/app.ts"), "utf8");
    expect(app).toContain('api.get("/health/ready"');
    const vars = envVars();
    for (const secret of ["DATABASE_URL", "MFA_ENCRYPTION_KEY", "WEB_ORIGIN"]) {
      expect(vars[secret], secret).toBeDefined();
      expect(vars[secret]!.value, `${secret} must not be inline`).toBeUndefined();
      expect(vars[secret]!.sync === "false" || vars[secret]!.generateValue === "true", secret).toBe(true);
    }
  });

  it("sets safe production defaults and only variables the API actually reads", () => {
    const vars = envVars();
    expect(vars.NODE_ENV!.value).toBe("production");
    expect(vars.COOKIE_SECURE!.value).toBe("true");
    expect(vars.AI_ENABLED!.value).toBe("false");
    expect(vars.JOB_ISOLATION!.value).toBe("process");
    const config = readFileSync(path.join(ROOT, "apps/api/src/config/env.ts"), "utf8");
    for (const key of Object.keys(vars)) expect(config.includes(key), `${key} is read by the API config`).toBe(true);
    // Free instances have an ephemeral filesystem: generation output must not point at a mounted disk.
    expect(vars.GENERATION_OUTPUT_DIR).toBeUndefined();
  });

  it("runs migrations before start, matching the non-root image layout", () => {
    // Render keeps the quotes of an inline "sh -c ..." command, so the sequence lives in a script copied into the
    // image (COPY . . into /app) and the dockerCommand only runs it.
    const command = scalar("dockerCommand")!;
    expect(command).toBe("sh /app/deploy/free-tier/render-start.sh");
    const script = readFileSync(path.join(ROOT, "deploy/free-tier/render-start.sh"), "utf8");
    expect(script).toMatch(/^#!\/bin\/sh/);
    expect(script).toContain("set -e");
    const migrate = script.indexOf("prisma migrate deploy --schema prisma/schema.prisma");
    const start = script.indexOf("exec node dist/server.js");
    expect(migrate).toBeGreaterThan(-1);
    expect(start).toBeGreaterThan(migrate);
    const dockerfile = readFileSync(path.join(ROOT, scalar("dockerfilePath")!), "utf8");
    expect(dockerfile).toContain("COPY . .");
    expect(dockerfile).toContain("WORKDIR /app/apps/api");
    expect(readFileSync(path.join(ROOT, ".dockerignore"), "utf8")).not.toMatch(/^deploy\/?$/m);
    expect(existsSync(path.join(ROOT, "apps/api/prisma/schema.prisma"))).toBe(true);
  });
});
