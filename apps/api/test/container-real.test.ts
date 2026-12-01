import { execFileSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { describe, expect, it } from "vitest";
import { RUN_DIR_PREFIX } from "../src/execution/worker.js";
import {
  CONTAINER_NAME_PREFIX,
  chooseIsolation,
  probeDocker,
  processIsolationDescription,
  resetDockerProbeCache,
  runInContainer,
} from "../src/modules/execution/container.js";

/**
 * Container execution: honest unavailability, and (when a Docker daemon plus the local image exist) a real container
 * is created, limited and removed, including after failures. Real-container tests skip cleanly otherwise.
 * The image is never pulled by the product; pull it once yourself to run these locally.
 */
const IMAGE = "node:24.22.3-alpine3.24";
const limits = { timeoutMs: 20_000, maxOutputBytes: 10_000, maxMemoryMb: 256, maxFiles: 100, maxDiskBytes: 1_000_000 };

resetDockerProbeCache();
const probe = await probeDocker(IMAGE);
const real = probe.usable;

const leftoverContainers = () =>
  execFileSync("docker", ["ps", "-a", "--filter", `name=${CONTAINER_NAME_PREFIX}`, "--format", "{{.Names}}"], {
    encoding: "utf8",
  })
    .split(/\r?\n/)
    .filter(Boolean);
const leftoverRunDirs = () => readdirSync(tmpdir()).filter((name) => name.startsWith(RUN_DIR_PREFIX));

describe("container isolation availability (no Docker needed)", () => {
  const missing = { executable: "docker-executable-that-does-not-exist" };

  it("reports NOT_YET_AVAILABLE when the daemon is unreachable and refuses when a container is required", async () => {
    resetDockerProbeCache();
    expect((await probeDocker(IMAGE, missing)).usable).toBe(false);
    resetDockerProbeCache();
    const auto = await chooseIsolation("auto", IMAGE, missing);
    expect(auto).toMatchObject({ mode: "process" });
    expect(auto.reason).toContain("NOT_YET_AVAILABLE");
    resetDockerProbeCache();
    expect(await chooseIsolation("container", IMAGE, missing)).toMatchObject({ mode: "process", unavailable: true });
    resetDockerProbeCache();
  });

  it("never lets the process-isolation label claim container isolation", () => {
    for (const blocks of [true, false]) {
      const text = processIsolationDescription(blocks);
      expect(text.startsWith("Process isolation")).toBe(true);
      expect(text).toContain("not a security boundary");
      expect(text).not.toMatch(/^Container isolation/);
    }
  });
});

describe.skipIf(!real)("real Docker container (local image present)", () => {
  it("runs a job in a real container with no network, then removes the container and run folder", async () => {
    const before = leftoverRunDirs().length;
    const result = await runInContainer({
      jobId: "real-ok",
      image: IMAGE,
      nodeArgs: [
        "-e",
        "const os=require('os');console.log('uid='+process.getuid());require('net').connect(80,'1.1.1.1').on('error',e=>console.log('net='+e.code));setTimeout(()=>{},500)",
      ],
      files: {},
      limits,
    });
    expect(result.status).toBe("SUCCEEDED");
    expect(result.stdout).toContain("uid=1000");
    expect(result.stdout).toMatch(/net=(ENETUNREACH|EAI_AGAIN|ECONNREFUSED|EADDRNOTAVAIL)/);
    expect(leftoverContainers()).toEqual([]);
    expect(leftoverRunDirs().length).toBe(before);
  });

  it("a failing job reports FAILED and leaves no container or temp workspace", async () => {
    const before = leftoverRunDirs().length;
    const result = await runInContainer({
      jobId: "real-fail",
      image: IMAGE,
      nodeArgs: ["-e", "console.error('boom');process.exit(3)"],
      files: {},
      limits,
    });
    expect(result).toMatchObject({ status: "FAILED", exitCode: 3 });
    expect(leftoverContainers()).toEqual([]);
    expect(leftoverRunDirs().length).toBe(before);
  });

  it("times out a runaway job and force-removes the running container", async () => {
    const before = leftoverRunDirs().length;
    const result = await runInContainer({
      jobId: "real-timeout",
      image: IMAGE,
      nodeArgs: ["-e", "setInterval(()=>{},1000)"],
      files: {},
      limits: { ...limits, timeoutMs: 2000 },
    });
    expect(result.status).toBe("TIMED_OUT");
    expect(leftoverContainers()).toEqual([]);
    expect(leftoverRunDirs().length).toBe(before);
  });

  it("cancels through AbortSignal and removes the container", async () => {
    const controller = new AbortController();
    const running = runInContainer({
      jobId: "real-cancel",
      image: IMAGE,
      nodeArgs: ["-e", "setInterval(()=>{},1000)"],
      files: {},
      limits,
      signal: controller.signal,
    });
    setTimeout(() => controller.abort(), 2500);
    const result = await running;
    expect(result.status).toBe("CANCELLED");
    expect(leftoverContainers()).toEqual([]);
  });
});
