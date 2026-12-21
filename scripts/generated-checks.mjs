/**
 * Pure helpers for scripts/validate-generated.mjs (no I/O), unit-tested by apps/api/test/generated-checks.test.ts.
 */
import path from "node:path";

export function buildableVariants(manifest) {
  const variants = [{ variant: "default", inputs: {} }];
  for (const input of manifest.inputs ?? []) {
    if (input.type === "boolean") {
      for (const value of [false, true])
        variants.push({ variant: `${input.id}=${value}`, inputs: { [input.id]: value } });
    } else if (input.type === "select") {
      const fallback = input.default ?? input.options[0]?.value;
      for (const option of input.options) {
        if (option.value !== fallback) {
          variants.push({ variant: `${input.id}=${option.value}`, inputs: { [input.id]: option.value } });
        }
      }
    }
  }
  return variants;
}

/** Marker that must never reach generated HTML unescaped. */
export const HOSTILE = '<b data-x="1">&</b>';

/** Non-default values for every input, within each input's limits; strings carry the HTML-hostile marker. */
export function customizedInputs(manifest) {
  const values = {};
  for (const input of manifest.inputs ?? []) {
    if (input.type === "boolean") values[input.id] = !(input.default ?? false);
    else if (input.type === "select") values[input.id] = input.options[input.options.length - 1].value;
    else if (input.type === "string" && input.format === "color") values[input.id] = "#0f766e";
    else if (input.type === "string" && input.format === "email") values[input.id] = "owner@example.org";
    else if (input.type === "string" && input.format === "identifier") values[input.id] = "custom-id";
    else {
      const max = input.maxLength ?? 80;
      const text = `Custom ${input.id} ${HOSTILE}`;
      values[input.id] = text.length <= max ? text : `Custom ${HOSTILE}`.slice(0, max);
    }
  }
  return values;
}

export const EXTERNAL_REF = /^(?:[a-z][a-z0-9+.-]*:|\/\/|#|\{)/i;

/** Problems in one generated HTML page: title, language, placeholders, escaping and broken local references. */
export function staticPageProblems(file, text, exists, customized) {
  const problems = [];
  if (!/<title>[^<]+<\/title>/i.test(text)) problems.push(`${file}: missing title`);
  if (!/<html[^>]*\slang="[a-z]{2}/i.test(text)) problems.push(`${file}: <html> has no lang attribute`);
  if (/\{\{[^}]*\}\}/.test(text)) problems.push(`${file}: unresolved placeholder`);
  if (customized && text.includes(HOSTILE)) problems.push(`${file}: an input value was inserted without HTML escaping`);
  for (const match of text.matchAll(/\s(?:href|src)="([^"]*)"/gi)) {
    const ref = match[1].trim();
    if (!ref || EXTERNAL_REF.test(ref)) continue;
    const local = ref.split(/[?#]/, 1)[0];
    if (!local) continue;
    const joined = path.posix.normalize(path.posix.join(path.posix.dirname(file), local));
    const resolved = joined === "." || joined === "./" ? "index.html" : joined;
    if (resolved.startsWith("..") || !exists(resolved)) problems.push(`${file}: broken local reference "${ref}"`);
  }
  return problems;
}

const versionOrder = (a, b) => a.localeCompare(b, "en", { numeric: true });

/**
 * Mark failures of older template versions as superseded when the newest version of the same template passes the
 * same variant. Mutates and returns the results; failures of the newest version are never superseded.
 */
export function markSuperseded(results) {
  const latest = new Map();
  for (const r of results) {
    const current = latest.get(r.template);
    if (!current || versionOrder(r.version, current) > 0) latest.set(r.template, r.version);
  }
  for (const r of results) {
    const newest = latest.get(r.template);
    if (r.ok || r.version === newest) continue;
    const fixed = results.find((o) => o.template === r.template && o.version === newest && o.variant === r.variant);
    if (fixed?.ok) r.superseded = newest;
  }
  return results;
}
