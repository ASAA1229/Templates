import path from "node:path";
import type { RenderedFile } from "./render.js";

const MAX_PREVIEW_BYTES = 400_000;

/**
 * Restricts the previewed page itself, on top of the sandboxed frame that shows it: no scripts, no network,
 * no forms. Only its own styles and embedded images are used.
 */
const PREVIEW_POLICY =
  "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; form-action 'none'\">";

/**
 * The start page of a generated static site as one self-contained document, so the wizard can show how it will
 * look before anything is written (TPL-CAT-08). Returns null for projects that must be built before they can be
 * viewed (a script entry point such as Vite's), and for projects without a start page.
 */
export function startPagePreview(files: Pick<RenderedFile, "path" | "content">[]): string | null {
  const page = files.find((file) => file.path === "index.html");
  if (!page) return null;
  const html = page.content.toString("utf8");
  if (/<script\b[^>]*\btype\s*=\s*["']?module\b[^>]*\bsrc\s*=/i.test(html)) return null;

  const withStyles = html.replace(/<link\b[^>]*>/gi, (tag) => {
    if (!/\brel\s*=\s*["']?stylesheet\b/i.test(tag)) return tag;
    const href = /\bhref\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1];
    const target = href ? path.posix.normalize(href.split(/[?#]/)[0]!) : "";
    const sheet = files.find((file) => file.path === target);
    if (!sheet) return "";
    return `<style>${sheet.content.toString("utf8").replace(/<\/style/gi, "<\\/style")}</style>`;
  });
  const head = /<head\b[^>]*>/i.exec(withStyles);
  if (!head) return null;
  const at = head.index + head[0].length;
  // Links would leave the preview: opening them in a new window is blocked by the frame, so they do nothing.
  const preview = `${withStyles.slice(0, at)}${PREVIEW_POLICY}<base target="_blank">${withStyles.slice(at)}`;
  return Buffer.byteLength(preview) > MAX_PREVIEW_BYTES ? null : preview;
}
