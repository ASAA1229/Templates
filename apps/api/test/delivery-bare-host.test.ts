import { execFileSync } from "node:child_process";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { defaultDeliveryProviders, providerViews } from "../src/modules/delivery/delivery.js";
import { LocalBareRepositoryHost, PLANNED_EXTERNAL_PROVIDERS } from "../src/modules/delivery/providers.js";
import { createHarness } from "./helpers.js";

/** TPL-D09: real-git bare remote provider (init, push, verify) in a temp directory; no network, no credentials. */
let dir: string;
let host: LocalBareRepositoryHost;
const author = { name: "Delivery Bot", email: "bot@asaa.test" };
const files = [
  { path: "README.md", content: Buffer.from("# demo\n") },
  { path: "src/index.ts", content: Buffer.from("export const x = 1;\n") },
];

beforeAll(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "asaa-bare-"));
  host = new LocalBareRepositoryHost(dir, "git", 30_000);
});
afterAll(async () => {
  await rm(dir, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 });
});

const git = (cwd: string, ...args: string[]) =>
  execFileSync("git", args, { cwd, encoding: "utf8", env: process.env }).trim();

describe("local bare Git repository host (real git)", () => {
  it("pushes into a bare repository and verifies commit, files and object integrity", async () => {
    const result = await host.createRepository({
      name: "bare-demo",
      description: "demo",
      files,
      defaultBranch: "main",
      author,
    });
    expect(result.location.endsWith("bare-demo.git")).toBe(true);
    expect(result.fileCount).toBe(2);
    expect(git(result.location, "rev-parse", "--is-bare-repository")).toBe("true");
    expect(git(result.location, "rev-parse", "refs/heads/main")).toBe(result.commit);
    const clone = path.join(dir, "clone-check");
    git(dir, "clone", "--quiet", result.location, clone);
    expect(git(result.location, "show", "HEAD:src/index.ts")).toBe("export const x = 1;");
    const staging = path.join(dir, ".bare-staging", "repositories");
    expect((await readdir(staging).catch(() => [])).filter((name) => name !== ".asaa-git")).toEqual([]);
  });

  it("refuses duplicates and invalid names and leaves nothing behind after a failed handoff", async () => {
    await expect(
      host.createRepository({ name: "bare-demo", description: "", files, defaultBranch: "main", author }),
    ).rejects.toThrow(/already exists/);
    await expect(
      host.createRepository({ name: "Bad Name", description: "", files, defaultBranch: "main", author }),
    ).rejects.toThrow(/lowercase/);
    await expect(
      host.createRepository({
        name: "unsafe-files",
        description: "",
        files: [{ path: "../escape.txt", content: Buffer.from("x") }],
        defaultBranch: "main",
        author,
      }),
    ).rejects.toThrow();
    expect(await readdir(path.join(dir, "bare-repositories"))).toEqual(["bare-demo.git"]);
    expect(
      (await readdir(path.join(dir, ".bare-staging", "repositories")).catch(() => [])).filter(
        (name) => name !== ".asaa-git",
      ),
    ).toEqual([]);
  });
});

describe("provider registry", () => {
  const h = createHarness();
  afterAll(() => h.close());

  it("registers the bare host; GitHub stays NOT_YET_AVAILABLE (planned, unavailable, no credential used)", () => {
    const views = providerViews(defaultDeliveryProviders(h.ctx));
    expect(views.find((v) => v.id === "local-bare-git")).toMatchObject({
      role: "REPOSITORY_HOST",
      external: false,
      available: true,
    });
    expect(views.find((v) => v.id === "github")).toMatchObject({ external: true, available: false });
    expect(PLANNED_EXTERNAL_PROVIDERS.find((p) => p.id === "github")?.available).toBe(false);
  });
});
