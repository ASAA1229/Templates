import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, Link, RouterProvider } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DraftEditor } from "@/features/authoring/DraftEditor";

/** The draft editor keeps unsaved work: saving one part, switching files or leaving never drops it silently. */
const draft = {
  id: "d1",
  templateId: "event-page",
  title: "Event page",
  category: "Events",
  version: "0.1.0",
  revision: 1,
  status: "DRAFT",
  submissionId: null,
  aiGenerated: false,
  aiFiles: [],
  problems: [],
  files: [
    { path: "README.md", bytes: 5 },
    { path: "index.html", bytes: 5 },
  ],
  manifest: {
    title: "Event page",
    description: "",
    category: "Events",
    version: "0.1.0",
    technologies: [],
    inputs: [],
  },
};
const calls: { url: string; method: string; body?: Record<string, unknown> }[] = [];
let failSave = false;
const confirm = vi.fn();

beforeEach(() => {
  calls.length = 0;
  failSave = false;
  confirm.mockReset().mockReturnValue(false);
  vi.stubGlobal("confirm", confirm);
  let revision = 1;
  let manifest: Record<string, unknown> = draft.manifest;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const method = init.method ?? "GET";
      const body = init.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : undefined;
      calls.push({ url, method, body });
      const json = (value: unknown, status = 200) =>
        new Response(JSON.stringify(value), { status, headers: { "content-type": "application/json" } });
      if (url.includes("/file?path=")) return json({ file: { content: `text of ${url.split("path=")[1]}` } });
      if (url.includes("/jarvis/")) return json({ status: { enabled: false, features: [], reachable: null } });
      if (method !== "GET" && failSave) return json({ error: { code: "CONFLICT", message: "Try later." } }, 409);
      if (method === "PATCH") manifest = { ...manifest, title: body!.title };
      if (method !== "GET") revision += 1;
      return json({ draft: { ...draft, revision, manifest } });
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

function renderEditor() {
  const router = createMemoryRouter(
    [
      {
        path: "/template-authoring/:draftId",
        element: (
          <>
            <Link to="/elsewhere">Leave</Link>
            <DraftEditor />
          </>
        ),
      },
      { path: "/elsewhere", element: <p>other page</p> },
      { path: "/template-authoring", element: <p>draft list</p> },
    ],
    { initialEntries: ["/template-authoring/d1"] },
  );
  render(<RouterProvider router={router} />);
}

describe("draft editor unsaved work", () => {
  it("keeps unsaved settings when a file is saved, and saves them with the newest revision", async () => {
    const user = userEvent.setup();
    renderEditor();
    const title = await screen.findByLabelText("Title");
    await user.type(title, " 2027");
    expect(screen.getByText("Unsaved changes")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "README.md" }));
    const file = await screen.findByDisplayValue("text of README.md");
    await user.type(file, "!");
    await user.click(screen.getByRole("button", { name: "Save file" }));
    expect(await screen.findByText("Saved README.md.")).toBeInTheDocument();
    expect(screen.getByLabelText("Title")).toHaveValue("Event page 2027");

    await user.click(screen.getByRole("button", { name: "Save settings" }));
    expect(await screen.findByText("Settings saved.")).toBeInTheDocument();
    expect(calls.find((call) => call.method === "PATCH")!.body).toMatchObject({
      title: "Event page 2027",
      expectedRevision: 2,
    });
    expect(screen.queryByText("Unsaved changes")).not.toBeInTheDocument();
    expect(confirm).not.toHaveBeenCalled();
  });

  it("asks before another file replaces unsaved text", async () => {
    const user = userEvent.setup();
    renderEditor();
    await user.click(await screen.findByRole("button", { name: "README.md" }));
    await user.type(await screen.findByDisplayValue("text of README.md"), "!");
    await user.click(screen.getByRole("button", { name: "index.html" }));
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText("Content of README.md")).toHaveValue("text of README.md!");
    confirm.mockReturnValue(true);
    await user.click(screen.getByRole("button", { name: "index.html" }));
    expect(await screen.findByDisplayValue("text of index.html")).toBeInTheDocument();
  });

  it("keeps the text after a failed save", async () => {
    const user = userEvent.setup();
    renderEditor();
    failSave = true;
    await user.type(await screen.findByLabelText("Title"), " 2027");
    await user.click(screen.getByRole("button", { name: "Save settings" }));
    expect(await screen.findByText("Try later.")).toBeInTheDocument();
    expect(screen.getByLabelText("Title")).toHaveValue("Event page 2027");
  });

  it("asks before leaving, and blocks submitting while something is unsaved", async () => {
    const user = userEvent.setup();
    renderEditor();
    await user.type(await screen.findByLabelText("Title"), "x");
    for (const box of screen.getAllByRole("checkbox")) await user.click(box);
    expect(screen.getByRole("button", { name: "Submit" })).toBeDisabled();
    expect(screen.getByText("Save or undo your changes first: Settings.")).toBeInTheDocument();
    await user.click(screen.getByRole("link", { name: "Leave" }));
    await waitFor(() => expect(confirm).toHaveBeenCalledTimes(1));
    expect(screen.queryByText("other page")).not.toBeInTheDocument();
    await user.type(screen.getByLabelText("Title"), "{Backspace}");
    expect(screen.getByRole("button", { name: "Submit" })).toBeEnabled();
    await user.click(screen.getByRole("link", { name: "Leave" }));
    expect(await screen.findByText("other page")).toBeInTheDocument();
    expect(confirm).toHaveBeenCalledTimes(1);
  });

  it("discards with a single question even when there is unsaved work", async () => {
    const user = userEvent.setup();
    confirm.mockReturnValue(true);
    renderEditor();
    await user.type(await screen.findByLabelText("Title"), "x");
    await user.click(screen.getByRole("button", { name: "Discard draft" }));
    await waitFor(() => expect(calls.some((call) => call.method === "DELETE")).toBe(true));
    expect(await screen.findByText("draft list")).toBeInTheDocument();
    expect(confirm).toHaveBeenCalledTimes(1);
  });
});
