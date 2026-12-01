#!/usr/bin/env node
/**
 * Static container build/security checks (zero dependencies, no Docker daemon needed).
 *
 * Errors (exit 1): unpinned or `latest` base image, ADD from a URL, secret-looking ENV/ARG values,
 * missing .dockerignore entries for secret files and .git.
 * Warnings (reported, exit 0): the image runs as root, no HEALTHCHECK in the Dockerfile (a compose healthcheck is fine).
 *
 * Usage: node scripts/check-container.mjs [Dockerfile ...]   (default: every Dockerfile under deploy/)
 *        node scripts/check-container.mjs --self-test
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export function checkDockerfile(text) {
  const errors = [];
  const warnings = [];
  const lines = text
    .replace(/\\\r?\n/g, " ")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"));
  const stages = new Set();
  let user = null;
  for (const line of lines) {
    const [instruction, ...rest] = line.split(/\s+/);
    const op = instruction.toUpperCase();
    const args = rest.join(" ");
    if (op === "FROM") {
      const image = rest.find((part) => !part.startsWith("--"));
      const alias = /\sAS\s+(\S+)/i.exec(args)?.[1];
      if (image && image !== "scratch" && !stages.has(image)) {
        const tag = image.includes("@sha256:") ? "digest" : image.split("/").pop().split(":")[1];
        if (!tag) errors.push(`FROM ${image}: pin an explicit version tag or digest.`);
        else if (tag === "latest") errors.push(`FROM ${image}: do not use the latest tag.`);
      }
      if (alias) stages.add(alias);
      user = null;
    } else if (op === "ADD" && /\bhttps?:\/\//i.test(args)) {
      errors.push("ADD from a URL is not allowed; download and verify in a RUN step instead.");
    } else if (op === "ENV" || op === "ARG") {
      if (/(PASSWORD|SECRET|TOKEN|API_?KEY|PRIVATE_?KEY)\w*\s*=\s*[^\s$"']+/i.test(args))
        errors.push(`${op} sets a secret-looking value; supply secrets at run time.`);
    } else if (op === "USER") {
      user = args.split(":")[0];
    }
  }
  if (!user || user === "root" || user === "0") warnings.push("The image runs as root; add a non-root USER.");
  if (!lines.some((line) => /^HEALTHCHECK\b/i.test(line)))
    warnings.push("No HEALTHCHECK in the Dockerfile (acceptable when the orchestrator defines one).");
  return { errors, warnings };
}

export function checkDockerignore(text) {
  const entries = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"));
  const errors = [];
  if (!entries.some((entry) => entry === ".git" || entry === ".git/")) errors.push(".dockerignore must exclude .git.");
  if (!entries.some((entry) => /\.env/.test(entry) || /local-prod/.test(entry)))
    errors.push(".dockerignore must exclude environment/secret files (.env*).");
  if (!entries.some((entry) => /node_modules/.test(entry))) errors.push(".dockerignore must exclude node_modules.");
  return { errors };
}

function findDockerfiles(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return findDockerfiles(full);
    return /^Dockerfile(\..+)?$/.test(name) ? [full] : [];
  });
}

function selfTest() {
  const bad = checkDockerfile("FROM node:latest\nADD https://x.example/a.tgz /a\nENV API_TOKEN=abc123\n");
  const good = checkDockerfile("FROM node:24.22.3-alpine3.24\nUSER node\nHEALTHCHECK CMD true\n");
  const multi = checkDockerfile("FROM node:24 AS build\nFROM build\nUSER app\n");
  const ok = bad.errors.length === 3 && good.errors.length + good.warnings.length === 0 && multi.errors.length === 0;
  const ignore =
    checkDockerignore(".git\nnode_modules\n.env\n").errors.length === 0 && checkDockerignore("").errors.length === 3;
  if (!ok || !ignore) {
    console.error("check-container self-test FAILED");
    process.exit(1);
  }
  console.log("check-container self-test passed");
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes("--self-test")) return selfTest();
  const files = args.length ? args : findDockerfiles(path.join(root, "deploy"));
  if (files.length === 0) {
    console.error("No Dockerfile found.");
    process.exit(1);
  }
  let failed = false;
  for (const file of files) {
    const { errors, warnings } = checkDockerfile(readFileSync(file, "utf8"));
    for (const message of errors) console.error(`ERROR ${path.relative(root, file)}: ${message}`);
    for (const message of warnings) console.warn(`WARN  ${path.relative(root, file)}: ${message}`);
    failed ||= errors.length > 0;
  }
  const ignorePath = path.join(root, ".dockerignore");
  if (!existsSync(ignorePath)) {
    console.error("ERROR .dockerignore is missing.");
    failed = true;
  } else {
    for (const message of checkDockerignore(readFileSync(ignorePath, "utf8")).errors) {
      console.error(`ERROR .dockerignore: ${message}`);
      failed = true;
    }
  }
  if (failed) process.exit(1);
  console.log(`Container checks passed for ${files.length} Dockerfile(s).`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
