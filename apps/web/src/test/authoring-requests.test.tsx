import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { StrictMode } from "react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthoringPage } from "@/features/authoring/AuthoringPage";

/** Request counts on the template authoring page (duplicate request investigation for /templates/authoring/drafts). */
const calls: { url: string; method: string; signal?: AbortSignal }[] = [];
let releaseCreate: (() => void) | null = null;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

beforeEach(() => {
  calls.length = 0;
  releaseCreate = null;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const method = init.method ?? "GET";
      calls.push({ url, method, signal: init.signal ?? undefined });
      if (url === "/api/templates/authoring/drafts" && method === "POST") {
        // Hold the create open so a second submit happens while the first is still in flight.
        await new Promise<void>((resolve) => (releaseCreate = resolve));
        return json({ draft: { id: "d1" } }, 201);
      }
      if (url === "/api/templates/authoring/drafts") return json({ drafts: [] });
      if (url === "/api/templates/library") return json({ templates: [] });
      if (url === "/api/ai/status") return json({ enabled: false, reachable: null, provider: "none" });
      return json({});
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

function renderPage(strict = false) {
  const router = createMemoryRouter(
    [
      { path: "/template-authoring", element: <AuthoringPage /> },
      { path: "/template-authoring/:id", element: <p>editor</p> },
    ],
    { initialEntries: ["/template-authoring"] },
  );
  const tree = <RouterProvider router={router} />;
  return render(strict ? <StrictMode>{tree}</StrictMode> : tree);
}

const draftGets = () => calls.filter((call) => call.url === "/api/templates/authoring/drafts" && call.method === "GET");
const draftPosts = () =>
  calls.filter((call) => call.url === "/api/templates/authoring/drafts" && call.method === "POST");

describe("template authoring requests", () => {
  it("loads the draft list once per mount", async () => {
    renderPage();
    expect(await screen.findByText("No drafts yet")).toBeInTheDocument();
    expect(draftGets()).toHaveLength(1);
  });

  it("under StrictMode (development only) the extra mount's request is aborted, leaving one live request", async () => {
    renderPage(true);
    expect(await screen.findByText("No drafts yet")).toBeInTheDocument();
    const live = draftGets().filter((call) => !call.signal?.aborted);
    expect(live).toHaveLength(1);
  });

  it("sends a single create request when the form is submitted twice in quick succession", async () => {
    renderPage();
    await screen.findByText("No drafts yet");
    fireEvent.change(screen.getByLabelText(/Template id/), { target: { value: "shop-lite" } });
    fireEvent.change(screen.getByLabelText(/^Title/), { target: { value: "Shop" } });
    fireEvent.change(screen.getByLabelText(/Category/), { target: { value: "Retail" } });
    const form = screen.getByRole("button", { name: "Create draft" }).closest("form")!;
    fireEvent.submit(form);
    fireEvent.submit(form);
    await waitFor(() => expect(releaseCreate).not.toBeNull());
    expect(draftPosts()).toHaveLength(1);
    releaseCreate!();
    expect(await screen.findByText("editor")).toBeInTheDocument();
    expect(draftPosts()).toHaveLength(1);
  });
});
