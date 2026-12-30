import { describe, expect, it } from "vitest";
import { startPagePreview } from "../src/modules/generation/page-preview.js";

const file = (path: string, text: string) => ({ path, content: Buffer.from(text) });
const page = (head: string, body = "<h1>Hi</h1>") =>
  file("index.html", `<!doctype html><html><head>${head}</head><body>${body}</body></html>`);

describe("start page preview (TPL-CAT-08)", () => {
  it("inlines the site's own stylesheet and puts the no-network policy first", () => {
    const html = startPagePreview([
      page('<link rel="stylesheet" href="./assets/styles.css?v=1" />'),
      file("assets/styles.css", "h1{color:red}</style><script>x()</script>"),
    ])!;
    expect(html).toContain("<style>h1{color:red}<\\/style><script>x()</script></style>");
    expect(html).not.toContain("<link");
    expect(html).toMatch(/<head><meta http-equiv="Content-Security-Policy" content="default-src 'none';/);
    expect(html.indexOf("Content-Security-Policy")).toBeLessThan(html.indexOf("<style>"));
  });

  it("drops stylesheets that are not part of the project", () => {
    const html = startPagePreview([page('<link rel="stylesheet" href="https://example.invalid/a.css">')])!;
    expect(html).not.toContain("example.invalid");
  });

  it("offers nothing when the project has no page to show yet", () => {
    expect(startPagePreview([file("README.md", "x")])).toBeNull();
    expect(startPagePreview([page("", '<script type="module" src="/src/main.tsx"></script>')])).toBeNull();
    expect(startPagePreview([file("index.html", "<h1>no head</h1>")])).toBeNull();
    expect(startPagePreview([page("", "x".repeat(400_001))])).toBeNull();
  });
});
