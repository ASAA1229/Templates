import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ErrorState } from "@/components/common";
import { ApiError, api, isWakingError } from "@/lib/api";
import { AuthProvider, useAuth, WAKE_RETRY_DELAYS_MS } from "@/lib/auth";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const gateway = () => new Response("<html>Bad gateway</html>", { status: 502 });
const OWNER = { id: "o1", email: "owner@asaa.test", displayName: "Owner", role: "OWNER", mfaEnabled: false };

let responses: Array<() => Response | Promise<Response>>;

function Probe() {
  const { status, owner, wakeGaveUp, retry } = useAuth();
  return (
    <div>
      <p data-testid="status">{status}</p>
      <p data-testid="owner">{owner?.email ?? "none"}</p>
      {wakeGaveUp && <p>gave up</p>}
      <button onClick={retry}>retry</button>
    </div>
  );
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      const next = responses.shift();
      if (!next) throw new TypeError("Failed to fetch");
      return next();
    }),
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("API client during a cold start", () => {
  it("reports gateway errors, non-JSON pages and network failures as waking, not as real answers", async () => {
    for (const make of [
      gateway,
      () => new Response("", { status: 504 }),
      () => new Response("<html>starting</html>", { status: 200 }),
    ]) {
      responses = [make];
      const error = await api("/auth/session").catch((caught: unknown) => caught);
      expect(isWakingError(error), String(error)).toBe(true);
      expect((error as ApiError).message).toMatch(/starting up/);
    }
    responses = [];
    expect(isWakingError(await api("/x").catch((caught: unknown) => caught))).toBe(true);
    responses = [() => json({ error: { code: "UNAUTHENTICATED", message: "Sign in to continue." } }, 401)];
    expect(isWakingError(await api("/x").catch((caught: unknown) => caught))).toBe(false);
    // A 503 the API itself produced (with an error body and request id) is a real answer.
    responses = [
      () => json({ error: { code: "UNAVAILABLE", message: "Down for maintenance.", requestId: "r1" } }, 503),
    ];
    const real = await api("/x").catch((caught: unknown) => caught);
    expect(isWakingError(real)).toBe(false);
    expect((real as ApiError).message).toBe("Down for maintenance.");
  });

  it("shows a waking error as a warning with a retry action", () => {
    render(
      <ErrorState error={new ApiError(502, "UNAVAILABLE", "The server is not answering yet.")} onRetry={vi.fn()} />,
    );
    expect(screen.getByRole("status")).toHaveTextContent("not answering yet");
    expect(screen.getByRole("button", { name: /try again/i })).toBeInTheDocument();
  });
});

describe("AuthProvider while the server wakes", () => {
  it("keeps a signed-in user signed in across a cold start instead of sending them to sign-in", async () => {
    responses = [gateway, gateway, () => json({ owner: OWNER })];
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    expect(await screen.findByText("waking")).toBeInTheDocument();
    await vi.advanceTimersByTimeAsync(WAKE_RETRY_DELAYS_MS[0]!);
    expect(screen.getByTestId("status")).toHaveTextContent("waking");
    await vi.advanceTimersByTimeAsync(WAKE_RETRY_DELAYS_MS[1]!);
    expect(await screen.findByText("signed-in")).toBeInTheDocument();
    expect(screen.getByTestId("owner")).toHaveTextContent("owner@asaa.test");
  });

  it("signs out only on a real 401", async () => {
    responses = [() => json({ error: { code: "UNAUTHENTICATED", message: "Sign in to continue." } }, 401)];
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    expect(await screen.findByText("signed-out")).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("offers a manual retry after the automatic retries are used up", async () => {
    responses = Array.from({ length: WAKE_RETRY_DELAYS_MS.length + 1 }, () => gateway);
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    for (const delay of WAKE_RETRY_DELAYS_MS) await vi.advanceTimersByTimeAsync(delay);
    expect(await screen.findByText("gave up")).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledTimes(WAKE_RETRY_DELAYS_MS.length + 1);
    responses = [() => json({ owner: OWNER })];
    await userEvent
      .setup({ advanceTimers: vi.advanceTimersByTime })
      .click(screen.getByRole("button", { name: "retry" }));
    expect(await screen.findByText("signed-in")).toBeInTheDocument();
  });
});
