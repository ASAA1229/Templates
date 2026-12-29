import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { HttpJarvisClient } from "../src/integrations/jarvis.js";
import { createHarness } from "./helpers.js";

/** Taxonomy rules a manager can run into: parents, stewards, versions and terms still in use. */
const h = createHarness();
const URL_ = "/api/catalog/taxonomy";
let owner: Awaited<ReturnType<typeof h.signedIn>>;

beforeEach(async () => {
  await h.reset();
  await h.ctx.prisma.$executeRawUnsafe('TRUNCATE "TaxonomyTerm" RESTART IDENTITY CASCADE');
  await h.createOwner();
  owner = await h.signedIn();
});
afterAll(() => h.close());

const create = (key: string, extra: Record<string, unknown> = {}) =>
  owner.post(URL_, { kind: "CATEGORY", key, label: key, ...extra });
async function term(key: string, extra: Record<string, unknown> = {}) {
  const response = await create(key, extra);
  expect(response.status).toBe(201);
  return response.body.term as { id: string; rowVersion: number };
}

describe("taxonomy rules", () => {
  it("refuses a parent that is missing, the term itself or one of its descendants", async () => {
    expect((await create("web", { parentKey: "missing" })).status).toBe(400);
    expect((await create("web", { parentKey: "web" })).status).toBe(400);
    const top = await term("top");
    await term("middle", { parentKey: "top" });
    await term("leaf", { parentKey: "middle" });
    const cycle = await owner.patch(`${URL_}/${top.id}`, { expectedVersion: top.rowVersion, parentKey: "leaf" });
    expect(cycle.status).toBe(400);
    expect(JSON.stringify(cycle.body)).toContain("cycle");
  });

  it("accepts only an active team member as steward and shows the name", async () => {
    expect((await create("web", { stewardId: randomUUID() })).status).toBe(400);
    const user = await h.ctx.prisma.owner.findFirstOrThrow();
    await term("web", { stewardId: user.id });
    const listed = (await owner.get(URL_)).body.terms.find((entry: { key: string }) => entry.key === "web");
    expect(listed.stewardName).toBe(user.displayName);
  });

  it("rejects an update based on an old version and keeps the first change", async () => {
    const web = await term("web");
    const update = (label: string) => owner.patch(`${URL_}/${web.id}`, { expectedVersion: web.rowVersion, label });
    expect((await update("Web apps")).status).toBe(200);
    expect((await update("Something else")).status).toBe(409);
    expect((await h.ctx.prisma.taxonomyTerm.findUniqueOrThrow({ where: { id: web.id } })).label).toBe("Web apps");
  });

  it("deletes a term only when it has no children, and answers 404 for unknown ids", async () => {
    const top = await term("top");
    const child = await term("child", { parentKey: "top" });
    expect((await owner.delete(`${URL_}/${top.id}`)).status).toBe(409);
    expect((await owner.delete(`${URL_}/${child.id}`)).status).toBe(204);
    expect((await owner.delete(`${URL_}/${top.id}`)).status).toBe(204);
    for (const id of [randomUUID(), "not-an-id"]) {
      expect((await owner.delete(`${URL_}/${id}`)).status).toBe(404);
      expect((await owner.patch(`${URL_}/${id}`, { expectedVersion: 1, label: "Any label" })).status).toBe(404);
    }
  });
});

describe("JARVIS gateway client", () => {
  const client = (reply: () => Promise<Response>) =>
    new HttpJarvisClient("http://127.0.0.1:1", "TEST-key", 1000, (async () => reply()) as typeof fetch);
  const json =
    (body: unknown, status = 200) =>
    async () =>
      new Response(JSON.stringify(body), { status });

  it("is reachable only when the gateway answers and has a model", async () => {
    expect(await client(json({ modelConfigured: true })).reachable("r1")).toBe(true);
    expect(await client(json({ modelConfigured: false })).reachable("r1")).toBe(false);
    expect(await client(json({}, 503)).reachable("r1")).toBe(false);
    expect(await client(() => Promise.reject(new TypeError("offline"))).reachable("r1")).toBe(false);
  });

  it("reports errors and empty answers without leaking the key", async () => {
    const feature = client(json({})).features[0]!;
    for (const reply of [json({}, 401), json({ choices: [{ message: { content: " " } }] }), json({})]) {
      const error = await client(reply)
        .invoke(feature, "text", "r1")
        .catch((e: Error) => e);
      expect(error).toBeInstanceOf(Error);
      expect(String(error)).not.toContain("TEST-key");
    }
  });
});
