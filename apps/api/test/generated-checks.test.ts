import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { TemplateLibrary, isUsable } from "../src/modules/generation/library.js";

/**
 * TPL-VAL: the pure checks behind scripts/validate-generated.mjs, and catalogue coverage reconciliation
 * (catalog/template-coverage.json must describe exactly what the template library contains).
 */
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../../..");
type Manifest = { inputs?: Record<string, unknown>[]; kind?: string; files?: { target: string }[] };
const checks = (await import(
  /* @vite-ignore */ new URL("../../../scripts/generated-checks.mjs", import.meta.url).href
)) as {
  HOSTILE: string;
  buildableVariants: (m: Manifest) => { variant: string; inputs: Record<string, unknown> }[];
  customizedInputs: (m: Manifest) => Record<string, string | boolean>;
  staticPageProblems: (file: string, text: string, exists: (rel: string) => boolean, customized: boolean) => string[];
  markSuperseded: (results: Result[]) => Result[];
};
type Result = { template: string; version: string; variant: string; ok: boolean; superseded?: string };

describe("generated-project validation checks", () => {
  it("derives buildable variants from the manifest: defaults, booleans both ways, every other select option", () => {
    const variants = checks.buildableVariants({
      inputs: [
        { id: "nodeVersion", type: "select", default: "24", options: [{ value: "24" }, { value: "22" }] },
        { id: "includeTests", type: "boolean", default: true },
        { id: "name", type: "string" },
      ],
    });
    expect(variants.map((v) => v.variant)).toEqual([
      "default",
      "nodeVersion=22",
      "includeTests=false",
      "includeTests=true",
    ]);
  });

  it("builds non-default, length-safe customized values with an HTML-hostile marker", () => {
    const values = checks.customizedInputs({
      inputs: [
        { id: "headline", type: "string", format: "text", maxLength: 120 },
        { id: "phone", type: "string", format: "text", maxLength: 20 },
        { id: "accent", type: "string", format: "color" },
        { id: "mail", type: "string", format: "email" },
        { id: "contact", type: "boolean", default: true },
        { id: "theme", type: "select", options: [{ value: "light" }, { value: "dark" }] },
      ],
    });
    expect(values.headline).toContain(checks.HOSTILE);
    expect(String(values.phone).length).toBeLessThanOrEqual(20);
    expect(values).toMatchObject({ accent: "#0f766e", mail: "owner@example.org", contact: false, theme: "dark" });
  });

  it("flags missing title or lang, placeholders, unescaped values and broken local references", () => {
    const files = new Set(["index.html", "styles.css", "about/index.html"]);
    const exists = (rel: string) => files.has(rel) || files.has(`${rel.replace(/\/$/, "")}/index.html`);
    const good =
      '<html lang="en"><head><title>Site</title><link href="styles.css"></head>' +
      '<a href="about/">About</a><a href="https://example.org">x</a><a href="#top">t</a>' +
      '<a href="mailto:a@b.c">m</a><a href="./">home</a></html>';
    expect(checks.staticPageProblems("index.html", good, exists, true)).toEqual([]);
    const bad = `<html><head></head><img src="logo.png"><p>{{ headline }}</p>${checks.HOSTILE}<a href="../x.html">x</a></html>`;
    const problems = checks.staticPageProblems("index.html", bad, exists, true);
    expect(problems).toEqual([
      "index.html: missing title",
      "index.html: <html> has no lang attribute",
      "index.html: unresolved placeholder",
      "index.html: an input value was inserted without HTML escaping",
      'index.html: broken local reference "logo.png"',
      'index.html: broken local reference "../x.html"',
    ]);
    // The hostile marker is only an error for the customized variant.
    expect(checks.staticPageProblems("index.html", `${good}${checks.HOSTILE}`, exists, false)).toEqual([]);
  });
});

describe("superseded versions", () => {
  it("excuses an older failure only when the newest version passes the same variant", () => {
    const results = checks.markSuperseded([
      { template: "a", version: "1.0.0", variant: "customized", ok: false },
      { template: "a", version: "1.10.0", variant: "customized", ok: true },
      { template: "a", version: "1.2.0", variant: "default", ok: false },
      { template: "a", version: "1.10.0", variant: "default", ok: false },
      { template: "b", version: "1.0.0", variant: "default", ok: false },
    ]);
    expect(results.map((r) => r.superseded ?? null)).toEqual(["1.10.0", null, null, null, null]);
  });
});

describe("catalogue coverage reconciliation", () => {
  it("lists every industry template exactly once and only templates that exist and are usable", async () => {
    const coverage = JSON.parse(await readFile(path.join(root, "catalog/template-coverage.json"), "utf8")) as {
      businessTypes: { id: string; templateIds: string[]; initialDemoTarget: number }[];
      sectors: { id: string }[];
    };
    const library = await new TemplateLibrary(path.join(root, "apps/api/template-library")).list();
    const templates = new Map(library.filter(isUsable).map((t) => [t.id, t]));
    expect(library.filter((t) => !isUsable(t)).map((t) => `${t.id}@${t.version}`)).toEqual([]);

    const listed = coverage.businessTypes.flatMap((type) => type.templateIds);
    expect(new Set(listed).size, "a template is listed under two business types").toBe(listed.length);
    for (const id of listed) {
      expect(templates.get(id)?.manifest.kind, `${id} is listed in coverage but not a usable template`).toBe(
        "template",
      );
    }
    for (const type of coverage.businessTypes) {
      expect(type.templateIds.length, `${type.id} is below its demo target`).toBeGreaterThanOrEqual(
        type.initialDemoTarget,
      );
    }
    // Every industry template in the library is accounted for; generic templates are prefixed by no business type.
    const prefixes = new Set(coverage.businessTypes.map((type) => type.id));
    const industry = [...templates.values()].filter(
      (t) => t.manifest.kind === "template" && prefixes.has(t.id.split("-")[0]!),
    );
    for (const template of industry) expect(listed, `${template.id} missing from coverage`).toContain(template.id);
  });
});
