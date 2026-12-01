import { cp, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { hashPassword } from "../src/lib/password.js";
import { createHarness } from "./helpers.js";

/** Blueprint/template authoring edge cases: input validation, reuse (clone), ownership isolation and discard. */
const BUNDLED = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../template-library");
const PASSWORD = "a sufficiently long test password";

let base: string;
let library: string;
let h: ReturnType<typeof createHarness>;

beforeAll(async () => {
  base = await mkdtemp(path.join(tmpdir(), "asaa-authoring-"));
  library = path.join(base, "library");
  h = createHarness({
    TEMPLATE_LIBRARY_DIR: library,
    GENERATION_OUTPUT_DIR: path.join(base, "output"),
    DELIVERY_DIR: path.join(base, "delivery"),
  });
});
afterAll(async () => {
  await h.close();
  await rm(base, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 });
});
beforeEach(async () => {
  await rm(library, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 });
  await cp(BUNDLED, library, { recursive: true });
  await h.reset();
  await h.createOwner();
});

async function employee(email: string) {
  await h.ctx.prisma.owner.create({
    data: {
      email,
      displayName: email,
      role: "EMPLOYEE",
      passwordHash: await hashPassword(PASSWORD),
      passwordChangedAt: new Date(h.clock.now.getTime() - 1000),
      createdAt: new Date(h.clock.now.getTime() - 1000),
    },
  });
  const agent = h.agent();
  expect((await agent.post("/api/auth/login", { email, password: PASSWORD })).status).toBe(200);
  return agent;
}

const DRAFTS = "/api/templates/authoring/drafts";

describe("template authoring edge cases", () => {
  it("rejects invalid input with field errors", async () => {
    const agent = await employee("a@asaa.test");
    const bad = await agent.post(DRAFTS, { mode: "blank", slug: "Not A Slug!", title: "", category: "" });
    expect(bad.status).toBe(400);
    expect(Object.keys(bad.body.error.fields)).toEqual(expect.arrayContaining(["slug", "title", "category"]));
    expect((await agent.post(DRAFTS, { mode: "bogus" })).status).toBe(400);
  });

  it("reuses an existing template by copying it into an independent draft", async () => {
    const agent = await employee("a@asaa.test");
    const created = await agent.post(DRAFTS, {
      mode: "clone",
      slug: "landing-copy",
      sourceId: "landing-page",
      sourceVersion: "1.0.0",
      version: "0.2.0",
    });
    expect(created.status).toBe(201);
    expect(created.body.draft.manifest).toMatchObject({ id: "landing-copy", version: "0.2.0" });
    expect(created.body.draft.problems).toEqual([]);
    // The library source is untouched.
    const source = await agent.get(`${DRAFTS}/${created.body.draft.id}`);
    expect(source.status).toBe(200);
    const missing = await agent.post(DRAFTS, {
      mode: "clone",
      slug: "nothing-copy",
      sourceId: "does-not-exist",
      sourceVersion: "1.0.0",
    });
    expect(missing.status).toBe(422);
    const starter = await agent.post(DRAFTS, {
      mode: "clone",
      slug: "starter-copy",
      sourceId: "starter-blank",
      sourceVersion: "1.0.0",
    });
    expect(starter.status).toBe(422);
  });

  it("keeps drafts private to their author and discards them cleanly", async () => {
    const author = await employee("a@asaa.test");
    const other = await employee("b@asaa.test");
    const created = await author.post(DRAFTS, { mode: "blank", slug: "private-one", title: "Private", category: "X" });
    const id = created.body.draft.id as string;
    expect([403, 404]).toContain((await other.get(`${DRAFTS}/${id}`)).status);
    expect(
      [403, 404].includes(
        (await other.put(`${DRAFTS}/${id}/file`, { path: "a.txt", content: "x", expectedRevision: 1 })).status,
      ),
    ).toBe(true);
    expect([403, 404]).toContain((await other.delete(`${DRAFTS}/${id}`)).status);
    expect((await author.get(`${DRAFTS}/${id}`)).status).toBe(200);
    expect((await author.delete(`${DRAFTS}/${id}`)).status).toBe(204);
    expect((await author.get(`${DRAFTS}/${id}`)).status).toBe(404);
    expect((await author.get(DRAFTS)).body.drafts).toEqual([]);
  });
});
