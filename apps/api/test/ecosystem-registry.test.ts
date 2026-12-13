import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { NextFunction, Request, Response } from "express";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { loadConfig } from "../src/config/env.js";
import { REQUEST_ID_PATTERN, requestId } from "../src/middleware/security.js";

// Drift guard for the vendored ASAA ecosystem registry: the same file is vendored in ASAA, JARVIS, Templates,
// Configuration and cloud, and every project checks its copy against the shared registry schema.
const contractsDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../contracts/asaa-ecosystem/v1");
const read = (name: string) => JSON.parse(readFileSync(path.join(contractsDir, name), "utf8"));
const registry = read("ecosystem-registry.json") as {
  schema: string;
  contracts: Record<string, string>;
  projects: Array<{ code: string; services: Array<Record<string, string>> }>;
};
const ALL_PROJECTS = ["ASAA", "CLOUD", "CONFIGURATION", "JARVIS", "PORTFOLIO", "TEMPLATES"];

describe("ASAA ecosystem registry (vendored copy)", () => {
  it("is valid against the shared registry schema", () => {
    const parsed = z.fromJSONSchema(read("ecosystem-registry.schema.json")).safeParse(registry);
    expect(parsed.success, JSON.stringify(parsed.error?.issues)).toBe(true);
    expect(registry.schema).toBe("asaa.ecosystem-registry.v1");
    expect(registry.contracts.correlationHeader).toBe("X-Request-ID");
  });

  it("lists every ecosystem project once, each service with a base URL and a unique id", () => {
    expect(registry.projects.map((p) => p.code).sort()).toEqual(ALL_PROJECTS);
    const services = registry.projects.flatMap((p) => p.services);
    expect(new Set(services.map((s) => s.service)).size).toBe(services.length);
    for (const s of services) expect(s.devBaseUrl ?? s.localProdBaseUrl, s.service).toBeTruthy();
    for (const name of ["service-manifest.schema.json", "event-envelope.schema.json"]) {
      expect([...read(name).properties.project.enum].sort(), name).toEqual(ALL_PROJECTS);
    }
  });

  it("matches what templates-api serves", () => {
    const api = registry.projects
      .find((p) => p.code === "TEMPLATES")
      ?.services.find((s) => s.service === "templates-api");
    expect(api?.manifestPath).toBe("/.well-known/asaa-service");
    expect(api?.devBaseUrl).toBe(
      `http://127.0.0.1:${loadConfig({ NODE_ENV: "test", DATABASE_URL: "postgresql://x@localhost/x" }).PORT}`,
    );
  });
});

describe("X-Request-ID correlation", () => {
  const run = (incoming?: string) => {
    const headers: Record<string, string> = {};
    const req = { get: (name: string) => (name === "x-request-id" ? incoming : undefined) } as unknown as Request;
    const res = { setHeader: (name: string, value: string) => (headers[name] = value) } as unknown as Response;
    let called = false;
    requestId()(req, res, (() => (called = true)) as NextFunction);
    expect(called).toBe(true);
    expect(headers["x-request-id"]).toBe(req.requestId);
    return req.requestId;
  };

  it("uses the ecosystem correlation id rule (same as the event envelope correlationId)", () => {
    expect(REQUEST_ID_PATTERN.source).toBe(read("event-envelope.schema.json").properties.correlationId.pattern);
  });

  it("reuses valid ids from sibling services (dots and underscores included) and replaces invalid or missing ones", () => {
    expect(run("trace-12345678")).toBe("trace-12345678");
    expect(run("asaa.req_0001")).toBe("asaa.req_0001");
    for (const bad of [undefined, "short", "has space 123", "x".repeat(65), 'a"}{injected']) {
      const id = run(bad);
      expect(id).not.toBe(bad);
      expect(id).toMatch(/^[0-9a-f-]{36}$/);
    }
  });
});
