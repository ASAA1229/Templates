import { render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LoginPage } from "@/features/auth/LoginPage";

vi.mock("@/lib/auth", () => ({
  useAuth: () => ({ status: "anonymous", signIn: vi.fn(), expired: false }),
}));

let statusResponses: Array<() => Response>;

function renderLogin() {
  const router = createMemoryRouter([{ path: "/login", element: <LoginPage /> }], { initialEntries: ["/login"] });
  render(<RouterProvider router={router} />);
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => (statusResponses.shift() ?? (() => json({ enabled: false })))()),
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("LoginPage single sign-on", () => {
  it("keeps checking while the server wakes up and shows the button once it answers", async () => {
    statusResponses = [
      () => new Response("Bad gateway", { status: 502 }),
      () => new Response("Bad gateway", { status: 502 }),
      () => json({ enabled: true }),
    ];
    renderLogin();
    expect(screen.queryByRole("button", { name: /single sign-on/i })).toBeNull();
    await vi.advanceTimersByTimeAsync(3_000);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(await screen.findByRole("button", { name: /single sign-on/i })).toBeInTheDocument();
  });

  it("hides the button when the server says single sign-on is off", async () => {
    statusResponses = [() => json({ enabled: false })];
    renderLogin();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(screen.queryByRole("button", { name: /single sign-on/i })).toBeNull();
    expect(vi.mocked(fetch)).toHaveBeenCalledTimes(1);
  });
});
