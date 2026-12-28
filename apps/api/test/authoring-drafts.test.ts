import { cp, mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Prisma } from "@prisma/client";
import express from "express";
import supertest from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { hashPassword } from "../src/lib/password.js";
import { errorHandler } from "../src/middleware/errors.js";
import { createHarness, type TestHarness } from "./helpers.js";

/**
 * Template authoring drafts are stored in the database (TemplateDraft / TemplateDraftFile).
 * Regression: the hosted API returned 500 for POST /api/templates/authoring/drafts because creating a draft ran
 * mkdir <TEMPLATE_LIBRARY_DIR>/.drafts and the library folder is read-only in the container (EACCES).
 */
const BUNDLED = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../template-library");
const PASSWORD = "a sufficiently long test password";
const DRAFTS = "/api/templates/authoring/drafts";

let base: string;
let library: string;
let h: TestHarness;

beforeAll(async () => {
  base = await mkdtemp(path.join(tmpdir(), "asaa-drafts-"));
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
  // Stand-in for the read-only library folder of the hosted container: nothing can be created at <library>/.drafts.
  await writeFile(path.join(library, ".drafts"), "not a folder");
  await h.reset();
  await h.createOwner();
});

async function member(harness: TestHarness, email: string, role: "EMPLOYEE" | "ADMIN" = "EMPLOYEE") {
  const owner = await harness.ctx.prisma.owner.create({
    data: {
      email,
      displayName: email,
      role,
      passwordHash: await hashPassword(PASSWORD),
      passwordChangedAt: new Date(harness.clock.now.getTime() - 1000),
      createdAt: new Date(harness.clock.now.getTime() - 1000),
    },
  });
  const agent = harness.agent();
  expect((await agent.post("/api/auth/login", { email, password: PASSWORD })).status).toBe(200);
  return { agent, id: owner.id };
}

const blank = (slug: string) => ({ mode: "blank", slug, title: `Title ${slug}`, category: "Retail", description: "" });

describe("template authoring drafts (database storage)", () => {
  it("lists an empty result and creates a draft even when the library folder is not writable", async () => {
    const { agent, id: ownerId } = await member(h, "a@asaa.test");
    const empty = await agent.get(DRAFTS);
    expect(empty.status).toBe(200);
    expect(empty.body).toEqual({ drafts: [] });

    const created = await agent.post(DRAFTS, blank("shop-lite"));
    expect(created.status).toBe(201);
    expect(created.body.draft).toMatchObject({
      templateId: "shop-lite",
      version: "0.1.0",
      status: "DRAFT",
      revision: 1,
      ownerId,
      problems: [],
      files: [{ path: "README.md", bytes: expect.any(Number) }],
    });
    // Persisted in the database; nothing was written to the library folder.
    const row = await h.ctx.prisma.templateDraft.findUnique({
      where: { id: created.body.draft.id },
      include: { files: true },
    });
    expect(row?.files.map((file) => file.path)).toEqual(["README.md"]);
    expect((await stat(path.join(library, ".drafts"))).isFile()).toBe(true);

    const listed = await agent.get(DRAFTS);
    expect(listed.body.drafts).toHaveLength(1);
    expect(listed.body.drafts[0]).toMatchObject({ id: created.body.draft.id, title: "Title shop-lite" });
  });

  it("opens, edits, saves and deletes a draft with revision checks", async () => {
    const { agent } = await member(h, "a@asaa.test");
    const id = (await agent.post(DRAFTS, blank("edit-me"))).body.draft.id as string;

    const opened = await agent.get(`${DRAFTS}/${id}`);
    expect(opened.status).toBe(200);
    expect(opened.body.draft.manifest).toMatchObject({ id: "edit-me", title: "Title edit-me" });

    const meta = await agent.patch(`${DRAFTS}/${id}/metadata`, { title: "Renamed", expectedRevision: 1 });
    expect(meta.status).toBe(200);
    expect(meta.body.draft).toMatchObject({ title: "Renamed", revision: 2 });

    const file = await agent.put(`${DRAFTS}/${id}/file`, {
      path: "src/index.txt",
      content: "Hello {{projectName}}",
      expectedRevision: 2,
    });
    expect(file.status).toBe(200);
    expect(file.body.draft.revision).toBe(3);
    expect(file.body.draft.problems).toEqual([]);
    const read = await agent.get(`${DRAFTS}/${id}/file?path=src/index.txt`);
    expect(read.body.file).toEqual({ path: "src/index.txt", content: "Hello {{projectName}}" });

    // A stale revision is a conflict, not an overwrite.
    const stale = await agent.patch(`${DRAFTS}/${id}/metadata`, { title: "Lost", expectedRevision: 2 });
    expect(stale.status).toBe(409);

    const removed = await agent.post(`${DRAFTS}/${id}/file/delete`, { path: "src/index.txt", expectedRevision: 3 });
    expect(removed.status).toBe(200);
    expect(removed.body.draft.files.map((entry: { path: string }) => entry.path)).toEqual(["README.md"]);
    const missingFile = await agent.post(`${DRAFTS}/${id}/file/delete`, { path: "nope.txt", expectedRevision: 4 });
    expect(missingFile.status).toBe(404);

    // Saved state is what a fresh read returns.
    const reread = await agent.get(`${DRAFTS}/${id}`);
    expect(reread.body.draft).toMatchObject({ title: "Renamed", revision: 4 });

    expect((await agent.delete(`${DRAFTS}/${id}`)).status).toBe(204);
    expect((await agent.get(`${DRAFTS}/${id}`)).status).toBe(404);
    expect(await h.ctx.prisma.templateDraftFile.count({ where: { draftId: id } })).toBe(0);
  });

  it("accepts exactly one of two concurrent edits based on the same revision", async () => {
    const { agent } = await member(h, "a@asaa.test");
    const id = (await agent.post(DRAFTS, blank("race"))).body.draft.id as string;
    const [first, second] = await Promise.all([
      agent.patch(`${DRAFTS}/${id}/metadata`, { title: "One", expectedRevision: 1 }),
      agent.patch(`${DRAFTS}/${id}/metadata`, { title: "Two", expectedRevision: 1 }),
    ]);
    expect([first.status, second.status].sort()).toEqual([200, 409]);
    expect((await agent.get(`${DRAFTS}/${id}`)).body.draft.revision).toBe(2);
  });

  it("returns 400/404 for bad input and ids without leaking internals", async () => {
    const { agent } = await member(h, "a@asaa.test");
    const invalid = await agent.post(DRAFTS, { mode: "blank", slug: "Bad Slug" });
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.code).toBe("VALIDATION_FAILED");
    for (const bad of ["not-a-uuid", "------------------------------------", "00000000-0000-0000-0000-000000000000"]) {
      const response = await agent.get(`${DRAFTS}/${bad}`);
      expect(response.status).toBe(404);
      expect(JSON.stringify(response.body)).not.toMatch(/prisma|stack|EACCES/i);
    }
    const id = (await agent.post(DRAFTS, blank("inputs"))).body.draft.id as string;
    const unsafe = await agent.put(`${DRAFTS}/${id}/file`, {
      path: "../escape.txt",
      content: "x",
      expectedRevision: 1,
    });
    expect(unsafe.status).toBe(400);
    const badBody = await agent.patch(`${DRAFTS}/${id}/metadata`, { title: "x" });
    expect(badBody.status).toBe(400);
  });

  it("enforces sign-in, ownership and author-only edits", async () => {
    expect((await h.agent().get(DRAFTS)).status).toBe(401);
    const author = await member(h, "a@asaa.test");
    const other = await member(h, "b@asaa.test");
    const admin = await member(h, "admin@asaa.test", "ADMIN");
    const id = (await author.agent.post(DRAFTS, blank("mine"))).body.draft.id as string;

    expect((await other.agent.get(DRAFTS)).body.drafts).toEqual([]);
    expect((await other.agent.get(`${DRAFTS}/${id}`)).status).toBe(404);
    expect((await other.agent.patch(`${DRAFTS}/${id}/metadata`, { title: "x", expectedRevision: 1 })).status).toBe(404);
    expect((await other.agent.delete(`${DRAFTS}/${id}`)).status).toBe(404);

    // Management may read every draft to support authors, but not edit or delete it.
    expect((await admin.agent.get(DRAFTS)).body.drafts).toHaveLength(1);
    expect((await admin.agent.get(`${DRAFTS}/${id}`)).status).toBe(200);
    expect((await admin.agent.patch(`${DRAFTS}/${id}/metadata`, { title: "x", expectedRevision: 1 })).status).toBe(403);
    expect((await admin.agent.delete(`${DRAFTS}/${id}`)).status).toBe(403);
    expect((await author.agent.get(`${DRAFTS}/${id}`)).body.draft.revision).toBe(1);
  });
});

describe("drafts saved on disk by earlier releases", () => {
  it("are copied into the database once and the files on disk are left in place", async () => {
    const legacyBase = await mkdtemp(path.join(tmpdir(), "asaa-legacy-drafts-"));
    const legacyLibrary = path.join(legacyBase, "library");
    await cp(BUNDLED, legacyLibrary, { recursive: true });
    const legacy = createHarness({
      TEMPLATE_LIBRARY_DIR: legacyLibrary,
      GENERATION_OUTPUT_DIR: path.join(legacyBase, "output"),
    });
    try {
      await legacy.reset();
      await legacy.createOwner();
      const author = await member(legacy, "legacy@asaa.test");
      const id = "11111111-2222-4333-8444-555555555555";
      const dir = path.join(legacyLibrary, ".drafts", id);
      await mkdir(path.join(dir, "files"), { recursive: true });
      // Reuse a valid manifest from a draft created through the API, then remove that draft.
      const made = await author.agent.post(DRAFTS, blank("legacy-one"));
      expect((await author.agent.delete(`${DRAFTS}/${made.body.draft.id}`)).status).toBe(204);
      const manifest = made.body.draft.manifest as Record<string, unknown>;
      await writeFile(path.join(dir, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
      await writeFile(path.join(dir, "files", "README.md"), "# {{projectName}}\n\n{{projectPurpose}}\n");
      const stamp = "2026-12-01T10:00:00.000Z";
      await writeFile(
        path.join(dir, "draft.json"),
        JSON.stringify({
          id,
          ownerId: author.id,
          templateId: "legacy-one",
          version: "0.1.0",
          aiGenerated: false,
          aiFiles: [],
          status: "DRAFT",
          revision: 3,
          submissionId: null,
          createdAt: stamp,
          updatedAt: stamp,
        }),
      );
      // The legacy import runs once per process; the delete above already triggered it, so use a fresh app.
      const fresh = createHarness({
        TEMPLATE_LIBRARY_DIR: legacyLibrary,
        GENERATION_OUTPUT_DIR: path.join(legacyBase, "o2"),
      });
      try {
        const agent = fresh.agent();
        expect((await agent.post("/api/auth/login", { email: "legacy@asaa.test", password: PASSWORD })).status).toBe(
          200,
        );
        const listed = await agent.get(DRAFTS);
        expect(listed.body.drafts).toEqual([
          expect.objectContaining({ id, templateId: "legacy-one", revision: 3, updatedAt: stamp }),
        ]);
        const opened = await agent.get(`${DRAFTS}/${id}`);
        expect(opened.body.draft.files).toEqual([{ path: "README.md", bytes: expect.any(Number) }]);
        expect(await readFile(path.join(dir, "draft.json"), "utf8")).toContain(id);
      } finally {
        await fresh.close();
      }
    } finally {
      await legacy.close();
      await rm(legacyBase, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 });
    }
  });
});

describe("database unavailable", () => {
  it("answers 503 without internal details", async () => {
    const app = express();
    app.get("/boom", () => {
      throw new Prisma.PrismaClientInitializationError("Can't reach database server at secret-host:5432", "6.19.3");
    });
    app.get("/timeout", () => {
      throw new Prisma.PrismaClientKnownRequestError("Timed out fetching a new connection", {
        code: "P2024",
        clientVersion: "6.19.3",
      });
    });
    app.use(errorHandler(h.ctx));
    for (const route of ["/boom", "/timeout"]) {
      const response = await supertest(app).get(route);
      expect(response.status).toBe(503);
      expect(response.body.error.code).toBe("UNAVAILABLE");
      expect(JSON.stringify(response.body)).not.toMatch(/secret-host|Timed out/);
    }
  });
});
