#!/usr/bin/env node
/**
 * Versioned release packaging (zero dependencies, zero cost).
 *
 *   node scripts/package-release.mjs            build .local/release/asaa-templates-<version>-<sha>.tar.gz
 *                                               + release-manifest.json + SHA256SUMS from tracked files (git archive)
 *   node scripts/package-release.mjs --verify   recompute the archive digest and compare with the manifest/SHA256SUMS
 *
 * The version comes from package.json; the archive contains only tracked files, so secrets and local state
 * (.env files, .local, node_modules) can never be packaged. Nothing is uploaded or published.
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.resolve(process.env.RELEASE_DIR || path.join(root, ".local", "release"));
const sha256 = (buffer) => createHash("sha256").update(buffer).digest("hex");

function git(args) {
  const result = spawnSync("git", args, { cwd: root, encoding: "buffer", maxBuffer: 512 * 1024 * 1024 });
  if (result.status !== 0) throw new Error(`git ${args[0]} failed: ${String(result.stderr).trim()}`);
  return result.stdout;
}

export function releaseName(version, commit) {
  if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(version)) throw new Error(`Invalid package version "${version}".`);
  return `asaa-templates-${version}-${commit.slice(0, 12)}`;
}

function build() {
  const version = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8")).version;
  const commit = String(git(["rev-parse", "HEAD"])).trim();
  const dirty = String(git(["status", "--porcelain", "--untracked-files=no"])).trim().length > 0;
  const name = releaseName(version, commit);
  const archive = git(["archive", "--format=tar.gz", `--prefix=${name}/`, "HEAD"]);
  mkdirSync(outDir, { recursive: true });
  const archiveFile = `${name}.tar.gz`;
  writeFileSync(path.join(outDir, archiveFile), archive);
  const manifest = {
    name: "asaa-templates",
    version,
    commit,
    uncommittedChanges: dirty,
    archive: archiveFile,
    sha256: sha256(archive),
    bytes: archive.length,
  };
  writeFileSync(path.join(outDir, "release-manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
  writeFileSync(path.join(outDir, "SHA256SUMS"), `${manifest.sha256}  ${archiveFile}\n`);
  console.log(`Packaged ${archiveFile} (${archive.length} bytes) sha256=${manifest.sha256}`);
}

function verify() {
  const manifest = JSON.parse(readFileSync(path.join(outDir, "release-manifest.json"), "utf8"));
  const archive = readFileSync(path.join(outDir, manifest.archive));
  const sums = readFileSync(path.join(outDir, "SHA256SUMS"), "utf8").trim();
  const actual = sha256(archive);
  const problems = [];
  if (actual !== manifest.sha256) problems.push("archive digest does not match release-manifest.json");
  if (archive.length !== manifest.bytes) problems.push("archive size does not match release-manifest.json");
  if (sums !== `${actual}  ${manifest.archive}`) problems.push("SHA256SUMS does not match the archive");
  if (!manifest.archive.startsWith(releaseName(manifest.version, manifest.commit)))
    problems.push("archive name does not match version and commit");
  if (problems.length) {
    for (const problem of problems) console.error(`ERROR ${problem}`);
    process.exit(1);
  }
  console.log(`Release ${manifest.archive} verified (sha256 ${actual}).`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes("--verify")) verify();
  else build();
}
