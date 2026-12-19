#!/usr/bin/env node
/**
 * Validate generated projects through real installation and builds.
 *   npm run validate:generated [-- --only <substring>] [--keep]
 * Generates each starter variant (no database; same pipeline as certification) into a temp dir, runs
 * `npm install` with an isolated cache, then build / typecheck / test when the generated package.json declares them.
 * Static (HTML-only) templates get a file sanity check. Report: .local/generated-validation/report.json
 */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildableVariants, customizedInputs, markSuperseded, staticPageProblems } from "./generated-checks.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const library = path.join(root, "apps/api/template-library");
const helper = path.join(root, "apps/api/src/cli/generate-for-validation.ts");
const reportFile = path.join(root, ".local/generated-validation/report.json");
const isWin = process.platform === "win32";
const INSTALL_TIMEOUT = 8 * 60_000;
const BUILD_TIMEOUT = 5 * 60_000;
const GENERATE_TIMEOUT = 2 * 60_000;
const args = process.argv.slice(2);
const only = args.includes("--only") ? args[args.indexOf("--only") + 1] : null;
const keep = args.includes("--keep");

/**
 * Every version of every template in the library is validated; nothing is hard-coded, so a new template or a new
 * version (for example 1.1.0) is covered as soon as it lands. Buildable starters (a generated package.json) run
 * the default inputs, each boolean both ways and every non-default select option. Static templates run the
 * defaults plus a "customized" variant with non-default, HTML-hostile values to prove customization and escaping.
 */
async function discover() {
  const entries = [];
  for (const idEntry of await readdir(library, { withFileTypes: true })) {
    if (!idEntry.isDirectory()) continue;
    for (const versionEntry of await readdir(path.join(library, idEntry.name), { withFileTypes: true })) {
      if (!versionEntry.isDirectory()) continue;
      const file = path.join(library, idEntry.name, versionEntry.name, "manifest.json");
      if (!existsSync(file)) continue;
      entries.push({
        id: idEntry.name,
        version: versionEntry.name,
        manifest: JSON.parse(await readFile(file, "utf8")),
      });
    }
  }
  return entries.sort(
    (a, b) => a.id.localeCompare(b.id) || a.version.localeCompare(b.version, "en", { numeric: true }),
  );
}

const isBuildable = (manifest) =>
  manifest.kind === "starter" && manifest.files.some((file) => file.target === "package.json");

const npmCli = path.join(path.dirname(process.execPath), "node_modules/npm/bin/npm-cli.js");

/** Run a command without a shell. On Windows npm is run through node + npm-cli.js (no .cmd shim needed). */
function run(command, argv, { cwd, timeout }) {
  return new Promise((resolve) => {
    const started = Date.now();
    let output = "";
    let timedOut = false;
    const viaNode = isWin && command === "npm" && existsSync(npmCli);
    const child = spawn(viaNode ? process.execPath : command, viaNode ? [npmCli, ...argv] : argv, {
      cwd,
      env: { ...process.env, CI: "true" },
      shell: false,
      windowsHide: true,
    });
    const timer = setTimeout(() => {
      timedOut = true;
      if (isWin) spawn("taskkill", ["/pid", String(child.pid), "/t", "/f"], { shell: false });
      else child.kill("SIGKILL");
    }, timeout);
    const collect = (chunk) => {
      output = (output + chunk.toString()).slice(-60_000);
    };
    child.stdout.on("data", collect);
    child.stderr.on("data", collect);
    child.on("error", (error) => {
      clearTimeout(timer);
      resolve({ ok: false, code: -1, seconds: 0, tail: String(error) });
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      const tail = output.trim().split(/\r?\n/).slice(-15).join("\n");
      resolve({
        ok: code === 0 && !timedOut,
        code: timedOut ? "timeout" : code,
        seconds: (Date.now() - started) / 1000,
        tail,
      });
    });
  });
}

const step = (r) => ({
  ok: r.ok,
  exitCode: r.code,
  seconds: Number(r.seconds.toFixed(1)),
  ...(r.ok ? {} : { tail: r.tail }),
});
const skipped = { ok: null, skipped: true };

function generate(template, version, inputs, out) {
  // Run tsx's CLI through node directly (no shell, so the JSON argument is passed verbatim on every platform).
  const tsx = path.join(root, "node_modules/tsx/dist/cli.mjs");
  return run(
    process.execPath,
    [tsx, helper, "--out", out, "--template", template, "--version", version, "--inputs", JSON.stringify(inputs)],
    { cwd: path.join(root, "apps/api"), timeout: GENERATE_TIMEOUT },
  );
}

const slug = (text) => text.replace(/[^a-z0-9]+/gi, "-");

async function validateBuildable(entry, base) {
  const dir = path.join(base, `${entry.template}-${slug(entry.version)}-${slug(entry.variant)}`);
  const result = {
    template: entry.template,
    version: entry.version,
    variant: entry.variant,
    kind: "buildable",
    ok: false,
  };
  const gen = await generate(entry.template, entry.version, entry.inputs, dir);
  result.generate = step(gen);
  if (!gen.ok) return result;
  const pkg = JSON.parse(await readFile(path.join(dir, "package.json"), "utf8"));
  const scripts = pkg.scripts ?? {};
  const cache = path.join(base, "npm-cache");
  const install = await run("npm", ["install", "--no-audit", "--no-fund", "--ignore-scripts=false", "--cache", cache], {
    cwd: dir,
    timeout: INSTALL_TIMEOUT,
  });
  result.install = step(install);
  if (!install.ok) return result;
  let allOk = true;
  for (const name of ["build", "typecheck", "test"]) {
    if (!scripts[name]) {
      result[name] = skipped;
      continue;
    }
    const r = await run("npm", ["run", name, "--silent"], { cwd: dir, timeout: BUILD_TIMEOUT });
    result[name] = step(r);
    allOk &&= r.ok;
  }
  if (!scripts.build && !scripts.typecheck) {
    // dev/start-only projects must at least type check.
    const r = await run("npm", ["exec", "--", "tsc", "--noEmit", "-p", "tsconfig.json"], {
      cwd: dir,
      timeout: BUILD_TIMEOUT,
    });
    result.typecheck = step(r);
    allOk &&= r.ok;
  }
  result.ok = allOk;
  return result;
}

/** Static templates: generate and check the output is a well-formed, self-contained site. */
async function validateStatic(entry, variant, inputs, base) {
  const dir = path.join(base, `static-${entry.id}-${slug(entry.version)}-${variant}`);
  const result = { template: entry.id, version: entry.version, variant, kind: "static", ok: false };
  const gen = await generate(entry.id, entry.version, inputs, dir);
  result.generate = step(gen);
  if (!gen.ok) return result;
  const all = (await readdir(dir, { recursive: true })).map((name) => name.split(path.sep).join("/"));
  const present = new Set(all);
  const exists = (rel) => present.has(rel) || present.has(`${rel.replace(/\/$/, "")}/index.html`);
  const html = all.filter((n) => n.endsWith(".html"));
  const problems = [];
  if (!html.length) problems.push("no HTML files generated");
  let echoed = false;
  for (const file of html) {
    const text = await readFile(path.join(dir, file), "utf8");
    problems.push(...staticPageProblems(file, text, exists, variant === "customized"));
    if (text.includes("Custom ")) echoed = true;
  }
  // The customized values must actually reach the output, otherwise customization is not proven.
  if (variant === "customized" && Object.keys(inputs).length > 0 && !echoed) {
    problems.push("customized input values do not appear in any generated page");
  }
  result.static = { ok: problems.length === 0, problems };
  result.ok = problems.length === 0;
  if (!result.ok) result.generate = { ...result.generate, ok: false, tail: problems.slice(0, 15).join("\n") };
  return result;
}

const base = await mkdtemp(path.join(tmpdir(), "asaa-validate-"));
const results = [];
const started = Date.now();
try {
  for (const entry of await discover()) {
    const label = `${entry.id}@${entry.version}`;
    if (only && !label.includes(only) && !entry.id.includes(only)) continue;
    if (isBuildable(entry.manifest)) {
      for (const variant of buildableVariants(entry.manifest)) {
        console.log(`> ${label} [${variant.variant}]`);
        results.push(await validateBuildable({ template: entry.id, version: entry.version, ...variant }, base));
      }
    } else if (entry.manifest.kind === "starter") {
      // Starters without a package.json (starter-blank) only have to generate.
      const gen = await generate(entry.id, entry.version, {}, path.join(base, `${entry.id}-${slug(entry.version)}`));
      results.push({
        template: entry.id,
        version: entry.version,
        variant: "default",
        kind: "static",
        ok: gen.ok,
        generate: step(gen),
      });
    } else {
      results.push(await validateStatic(entry, "default", {}, base));
      results.push(await validateStatic(entry, "customized", customizedInputs(entry.manifest), base));
    }
  }
} finally {
  if (!keep) await rm(base, { recursive: true, force: true, maxRetries: 3 }).catch(() => {});
}

const cell = (s) =>
  !s ? "-" : s.skipped ? "skipped" : `${s.ok ? "ok" : "FAIL"}${s.seconds !== undefined ? ` ${s.seconds}s` : ""}`;
console.log("\nproject / variant                          generate  install        build          typecheck      test");
for (const r of results.filter((x) => x.kind === "buildable")) {
  const label = `${r.template}@${r.version} [${r.variant}]`.padEnd(42);
  console.log(
    `${label} ${cell(r.generate).padEnd(9)} ${cell(r.install).padEnd(14)} ${cell(r.build).padEnd(14)} ${cell(r.typecheck).padEnd(14)} ${cell(r.test)}`,
  );
}
const statics = results.filter((r) => r.kind === "static");
console.log(`static templates: ${statics.filter((r) => r.ok).length}/${statics.length} ok`);
// Released versions are immutable, so a defect in an older version is fixed by publishing a newer one. Such a
// failure is still reported (and recorded in the report), but it does not fail the run when the newest version of
// the same template passes the same variant.
markSuperseded(results);
const superseded = results.filter((r) => !r.ok && r.superseded);
for (const r of superseded) {
  console.log(`\nSUPERSEDED ${r.template}@${r.version} [${r.variant}] fails; fixed in ${r.superseded}`);
  if (r.generate?.tail) console.log(r.generate.tail.replace(/^/gm, "    "));
}
const failed = results.filter((r) => !r.ok && !r.superseded);
for (const r of failed) {
  console.log(`\nFAILED ${r.template}@${r.version} [${r.variant}]`);
  for (const name of ["generate", "install", "build", "typecheck", "test"]) {
    const s = r[name];
    if (s && s.ok === false) console.log(`  ${name} exit ${s.exitCode}:\n${(s.tail ?? "").replace(/^/gm, "    ")}`);
  }
}
await mkdir(path.dirname(reportFile), { recursive: true });
const report = {
  schemaVersion: 1,
  node: process.version,
  platform: process.platform,
  totalSeconds: Number(((Date.now() - started) / 1000).toFixed(1)),
  summary: { total: results.length, failed: failed.length, superseded: superseded.length },
  results,
};
await writeFile(reportFile, `${JSON.stringify(report, null, 2)}\n`);
console.log(
  `\n${results.length - failed.length - superseded.length}/${results.length} ok, ${superseded.length} superseded, ${failed.length} failed. Report: ${reportFile}`,
);
process.exit(failed.length ? 1 : 0);
