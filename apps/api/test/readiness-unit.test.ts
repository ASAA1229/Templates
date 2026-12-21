import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import type { AppContext } from "../src/context.js";
import { buildCommit } from "../src/lib/build-info.js";
import { readinessChecks } from "../src/modules/ops/readiness.js";

/** Readiness logic without a live database: the Prisma client is replaced by a stub. */
describe("readiness checks (database and migration states)", () => {
  const scratch = mkdtempSync(path.join(tmpdir(), "readiness-unit-"));

  afterAll(() => rmSync(scratch, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 }));

  function contextWith(queryRaw: (sql: string) => Promise<unknown>): AppContext {
    return {
      config: { TEMPLATE_LIBRARY_DIR: scratch, GENERATION_OUTPUT_DIR: path.join(scratch, "out") },
      prisma: {
        $queryRaw: (strings: TemplateStringsArray) => queryRaw(strings.join("?")),
      },
    } as unknown as AppContext;
  }

  const migrationQuery = (pending: bigint) => async (sql: string) =>
    sql.includes("_prisma_migrations") ? [{ pending }] : [{ "?column?": 1 }];

  it("is fully ok when the database answers and no migration is unfinished or rolled back", async () => {
    expect(await readinessChecks(contextWith(migrationQuery(0n)))).toEqual({
      database: "ok",
      migrations: "ok",
      templateLibrary: "ok",
      generationOutput: "ok",
    });
  });

  it("fails the migrations check when a migration is unfinished, failed or rolled back", async () => {
    const checks = await readinessChecks(contextWith(migrationQuery(1n)));
    expect(checks.database).toBe("ok");
    expect(checks.migrations).toBe("fail");
  });

  it("fails the migrations check when the migrations table cannot be read", async () => {
    const checks = await readinessChecks(
      contextWith(async (sql) => {
        if (sql.includes("_prisma_migrations")) throw new Error('relation "_prisma_migrations" does not exist');
        return [{ "?column?": 1 }];
      }),
    );
    expect(checks).toMatchObject({ database: "ok", migrations: "fail" });
  });

  it("fails both database and migrations when the database is unreachable", async () => {
    const checks = await readinessChecks(
      contextWith(async () => {
        throw new Error("connect ECONNREFUSED");
      }),
    );
    expect(checks).toMatchObject({ database: "fail", migrations: "fail", templateLibrary: "ok" });
  });

  it("treats an empty migrations count result as not ready", async () => {
    const checks = await readinessChecks(contextWith(async (sql) => (sql.includes("_prisma_migrations") ? [] : [1])));
    expect(checks.migrations).toBe("fail");
  });
});

describe("deployed commit reporting", () => {
  const sha = "a527b5f2ef89a9446c205511542edae79d351e89";

  it("prefers BUILD_COMMIT and normalises case", () => {
    expect(buildCommit({ BUILD_COMMIT: sha.toUpperCase(), RENDER_GIT_COMMIT: "1234567" })).toBe(sha);
  });

  it("falls back to Render's RENDER_GIT_COMMIT", () => {
    expect(buildCommit({ RENDER_GIT_COMMIT: ` ${sha} ` })).toBe(sha);
  });

  it("skips an invalid BUILD_COMMIT and returns null when nothing valid is set", () => {
    expect(buildCommit({ BUILD_COMMIT: "not-a-sha", RENDER_GIT_COMMIT: sha })).toBe(sha);
    expect(buildCommit({ BUILD_COMMIT: "$(rm -rf /)" })).toBeNull();
    expect(buildCommit({})).toBeNull();
  });
});
