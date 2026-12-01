import { spawnSync } from "node:child_process";
import { appendFileSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const script = path.join(root, "scripts", "package-release.mjs");
const dir = mkdtempSync(path.join(tmpdir(), "asaa-release-"));
afterAll(() => rmSync(dir, { recursive: true, force: true, maxRetries: 5 }));

const run = (...args: string[]) =>
  spawnSync(process.execPath, [script, ...args], {
    cwd: root,
    env: { ...process.env, RELEASE_DIR: dir },
    encoding: "utf8",
  });

describe("versioned release packaging", () => {
  it("packages tracked files with a manifest and checksums, verifies, and detects tampering", () => {
    const built = run();
    expect(built.status, built.stderr).toBe(0);
    const manifest = JSON.parse(readFileSync(path.join(dir, "release-manifest.json"), "utf8"));
    const pkg = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"));
    expect(manifest).toMatchObject({ name: "asaa-templates", version: pkg.version });
    expect(manifest.commit).toMatch(/^[0-9a-f]{40}$/);
    expect(manifest.archive).toBe(`asaa-templates-${pkg.version}-${manifest.commit.slice(0, 12)}.tar.gz`);
    expect(readFileSync(path.join(dir, "SHA256SUMS"), "utf8")).toBe(`${manifest.sha256}  ${manifest.archive}\n`);
    expect(run("--verify").status).toBe(0);

    appendFileSync(path.join(dir, manifest.archive), "tamper");
    const tampered = run("--verify");
    expect(tampered.status).toBe(1);
    expect(tampered.stderr).toMatch(/digest does not match/);
  });
});
