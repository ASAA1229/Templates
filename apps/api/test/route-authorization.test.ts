import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hashPassword } from "../src/lib/password.js";
import { createHarness } from "./helpers.js";

/**
 * TPL-T05: endpoint-level authorization on EVERY protected route. Routes are enumerated programmatically from the
 * source (router registrations joined to their mount prefix in app.ts), so a newly added route is exercised
 * automatically for anonymous, read-only project member, unrelated (cross-project) and platform-owner callers.
 */
const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../src");
const PASSWORD = "a sufficiently long test password";
const UUID = "00000000-0000-4000-8000-000000000001";

interface Route {
  method: "get" | "post" | "put" | "patch" | "delete";
  template: string;
  file: string;
}

async function walk(dir: string, out: string[] = []): Promise<string[]> {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) await walk(full, out);
    else if (entry.name.endsWith(".ts") && !entry.name.endsWith(".test.ts")) out.push(full);
  }
  return out;
}

/** Mount prefix of each router factory, parsed from app.ts (api.use("/prefix", xRouter(...)). */
async function mounts(): Promise<Map<string, string>> {
  const app = await readFile(path.join(SRC, "app.ts"), "utf8");
  const map = new Map<string, string>();
  for (const m of app.matchAll(/api\.use\(\s*"([^"]*)"\s*,\s*(\w+)\(/g)) map.set(m[2]!, m[1]!);
  return map;
}

async function enumerateRoutes(): Promise<Route[]> {
  const prefixes = await mounts();
  const routes: Route[] = [];
  for (const file of await walk(path.join(SRC, "modules"))) {
    const source = await readFile(file, "utf8");
    // Split the file into regions by exported factory so each router gets its own prefix.
    const marks = [...source.matchAll(/export function (\w+)\(/g)].map((m) => ({ name: m[1]!, at: m.index! }));
    const base = path.basename(file);
    for (const m of source.matchAll(/router\s*\.\s*(get|post|put|patch|delete)\(\s*"([^"]*)"/g)) {
      const owner = [...marks].reverse().find((mark) => mark.at < m.index!);
      let prefix = owner ? prefixes.get(owner.name) : undefined;
      // Routes registered onto the auth router from sibling files.
      if (prefix === undefined && ["mfa.ts", "sso.ts"].includes(base)) prefix = "/auth";
      if (prefix === undefined) continue;
      const tail = m[2] === "/" ? "" : m[2];
      routes.push({
        method: m[1] as Route["method"],
        template: `/api${prefix === "/" ? "" : prefix}${tail}`,
        file: base,
      });
    }
  }
  return routes;
}

let base: string;
let h: ReturnType<typeof createHarness>;
let routes: Route[];
let projectId: string;
type Agent = ReturnType<typeof h.agent>;
let agents: { anonymous: Agent; viewer: Agent; stranger: Agent; owner: Agent };

async function member(email: string, role: "EMPLOYEE" | "TESTER") {
  await h.ctx.prisma.owner.create({
    data: {
      email,
      displayName: email.split("@")[0]!,
      role,
      passwordHash: await hashPassword(PASSWORD),
      passwordChangedAt: new Date(h.clock.now.getTime() - 1000),
      createdAt: new Date(h.clock.now.getTime() - 1000),
    },
  });
  const agent = h.agent();
  expect((await agent.post("/api/auth/login", { email, password: PASSWORD })).status).toBe(200);
  return agent;
}

function fill(template: string, real: boolean): string {
  return template.replace(/:(\w+)/g, (_all, name: string) =>
    real && /^(projectId|id)$/.test(name) && template.startsWith("/api/projects") ? projectId : UUID,
  );
}

const call = (agent: Agent, route: Route, url: string) => agent[route.method](url);
const label = (route: Route, status: number) => `${route.method.toUpperCase()} ${route.template} -> ${status}`;
const projectScoped = (route: Route) => /^\/api\/projects\/:(projectId|id)(\/|$)/.test(route.template);

beforeAll(async () => {
  base = await mkdtemp(path.join(tmpdir(), "asaa-routes-"));
  h = createHarness({ GENERATION_OUTPUT_DIR: path.join(base, "output") });
  await h.reset();
  await h.createOwner();
  const owner = await h.signedIn();
  const creator = await member("creator@asaa.test", "EMPLOYEE");
  const viewer = await member("viewer@asaa.test", "TESTER");
  const stranger = await member("stranger@asaa.test", "EMPLOYEE");
  const created = await creator.post("/api/projects", { key: "ROUTES", name: "Routes", purpose: "authz" });
  expect(created.status).toBe(201);
  projectId = created.body.project.id;
  const added = await creator.post(`/api/projects/${projectId}/members`, { email: "viewer@asaa.test", role: "VIEWER" });
  expect(added.status).toBe(200);
  agents = { anonymous: h.agent(), viewer, stranger, owner };
  routes = await enumerateRoutes();
});
afterAll(async () => {
  await h.close();
  await rm(base, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 });
});

/** Routes deliberately reachable without a session (sign-in, activation, SSO entry, health). */
const PUBLIC_PREFIXES = [
  "/api/auth/login",
  "/api/auth/logout",
  "/api/auth/access-requests",
  "/api/auth/password-reset/consume",
  // Single sign-on entry points only: /api/auth/sso/link needs a session and is checked like any other route.
  "/api/auth/sso/status",
  "/api/auth/sso/login",
  "/api/auth/sso/callback",
  "/api/auth/sso/mfa",
  "/api/health",
];
const isPublic = (route: Route) =>
  PUBLIC_PREFIXES.some((p) => route.template.startsWith(p)) && !route.template.includes("/:");
/** Routes that end or alter the calling session; excluded from the platform-owner pass only. */
const selfDestructive = (route: Route) => route.template.startsWith("/api/auth/");

/** Filled in from observed, reviewed behavior; each entry must carry a justification. */
const VIEWER_WRITE_ALLOWLIST: string[] = [
  // Presence heartbeat is read-level by design; claiming EDITING separately requires write access.
  "POST /api/projects/:projectId/collaboration/presence -> 200",
  // Read-only probe of the local tool chain (workspace:read); it changes nothing in the project.
  "POST /api/projects/:projectId/workspace/environment/check -> 200",
];
const OWNER_EXCEPTIONS: string[] = [];

describe("TPL-T05 route enumeration", () => {
  it("finds the full route table, including every mounted router", () => {
    expect(routes.length).toBeGreaterThanOrEqual(100);
    const prefixes = new Set(routes.map((r) => r.template.split("/")[2]));
    for (const expected of [
      "auth",
      "projects",
      "catalog",
      "generations",
      "templates",
      "tools",
      "connectors",
      "delivery",
    ])
      expect(prefixes.has(expected), expected).toBe(true);
  });

  it("anonymous callers get 401 on every protected route", async () => {
    const failures: string[] = [];
    for (const route of routes.filter((r) => !isPublic(r))) {
      const response = await call(agents.anonymous, route, fill(route.template, true));
      if (response.status !== 401) failures.push(label(route, response.status));
    }
    expect(failures).toEqual([]);
  });

  it("unrelated users cannot read or change another project through any project-scoped route", async () => {
    const failures: string[] = [];
    const scoped = routes.filter(projectScoped);
    expect(scoped.length).toBeGreaterThan(40);
    for (const route of scoped) {
      const response = await call(agents.stranger, route, fill(route.template, true));
      if (![401, 403, 404].includes(response.status)) failures.push(label(route, response.status));
    }
    expect(failures).toEqual([]);
  });

  it("read-only members cannot perform project-scoped writes", async () => {
    const failures: string[] = [];
    for (const route of routes.filter((r) => r.method !== "get" && projectScoped(r))) {
      const response = await call(agents.viewer, route, fill(route.template, true));
      if (response.status >= 200 && response.status < 300) failures.push(label(route, response.status));
    }
    expect(failures).toEqual(VIEWER_WRITE_ALLOWLIST);
  });

  it("the platform owner is never rejected as unauthenticated or forbidden, and no handler fails with 5xx", async () => {
    const failures: string[] = [];
    for (const route of routes.filter((r) => !selfDestructive(r))) {
      // Unknown identifiers keep this pass non-destructive: handlers answer 400/404 and never mutate real data.
      const response = await call(agents.owner, route, fill(route.template, false));
      if (response.status === 401 || response.status === 403 || response.status >= 500)
        failures.push(label(route, response.status));
    }
    expect(failures).toEqual(OWNER_EXCEPTIONS);
  });
});
