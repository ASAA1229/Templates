#!/usr/bin/env node
/**
 * Web performance budget: gzip size of the built web app (apps/web/dist/assets). Run after `npm run build`.
 *   npm run perf:budget
 * Budgets are generous ceilings over the current build; a breach exits 1. Override with BUDGET_JS_KB / BUDGET_CSS_KB.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../apps/web/dist/assets");
const jsBudgetKb = Number(process.env.BUDGET_JS_KB ?? 300);
const cssBudgetKb = Number(process.env.BUDGET_CSS_KB ?? 40);
let files;
try {
  files = readdirSync(dir).filter((f) => /\.(js|css)$/.test(f));
} catch {
  console.error(`No build found at ${dir}. Run "npm run build" first.`);
  process.exit(1);
}
const gz = (f) => gzipSync(readFileSync(path.join(dir, f))).length / 1024;
const js = files.filter((f) => f.endsWith(".js"));
const css = files.filter((f) => f.endsWith(".css"));
const sum = (list) => list.reduce((total, f) => total + gz(f), 0);
const rows = [
  ["JavaScript (gzip, total)", sum(js), jsBudgetKb],
  ["CSS (gzip, total)", sum(css), cssBudgetKb],
];
let failed = false;
for (const [label, size, budget] of rows) {
  const ok = size <= budget;
  failed ||= !ok;
  console.log(`${ok ? "ok  " : "FAIL"} ${label}: ${size.toFixed(1)} KB (budget ${budget} KB)`);
}
process.exit(failed ? 1 : 0);
