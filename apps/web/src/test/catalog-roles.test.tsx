import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { routes } from "@/App";
import { activityLabel } from "@/lib/activity";
import { AuthProvider } from "@/lib/auth";

/** People see only the catalog and navigation actions their role may use; the API still enforces every permission. */
const item = {
  id: "i1",
  slug: "clinic-booking",
  title: "Clinic booking",
  description: "",
  kind: "TEMPLATE",
  category: "Healthcare",
  sector: null,
  technologies: [],
  tags: [],
  version: "1.0.0",
  lifecycle: "ACTIVE",
  trustStatus: "TRUSTED",
  sourceType: "AUTHORED",
  sourceReference: null,
  license: "MIT",
  ownership: "ASAA",
  dependencies: [],
  contentRef: "clinic-booking",
  rowVersion: 1,
};
const libraryItem = (id: string, title: string, approved: boolean) => ({
  id,
  version: "1.0.0",
  title,
  kind: "template",
  license: "MIT",
  technologies: [],
  valid: true,
  problems: [],
  approved,
  catalogItemId: null,
});

function open(role: string, path = "/catalog", items: unknown[] = [item]) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      const body = url.includes("/auth/session")
        ? { owner: { id: "o1", email: "person@asaa.test", displayName: "Person", role } }
        : url.includes("/templates/library")
          ? { templates: [libraryItem("a", "School site", false), libraryItem("b", "Clinic site", true)] }
          : url.includes("/taxonomy")
            ? { terms: [] }
            : url.includes("/tools")
              ? { items: [] }
              : { items, categories: ["Healthcare"] };
      return new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
    }),
  );
  render(
    <AuthProvider>
      <RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />
    </AuthProvider>,
  );
}
afterEach(() => vi.unstubAllGlobals());

describe("catalog by role", () => {
  it("offers an employee only what they may do", async () => {
    open("EMPLOYEE");
    expect(await screen.findByRole("link", { name: /Use template Clinic booking/ })).toBeInTheDocument();
    expect(await screen.findByText("School site")).toBeInTheDocument();
    for (const name of [/Register item/, /Deprecate/, /^Approve/])
      expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
    const nav = screen.getByRole("navigation", { name: "Main navigation" });
    expect(within(nav).queryByRole("link", { name: "Audit log" })).not.toBeInTheDocument();
    expect(within(nav).queryByRole("link", { name: "Team members" })).not.toBeInTheDocument();
    expect(within(nav).getByRole("link", { name: "Security" })).toBeInTheDocument();
  });

  it.each(["OWNER", "ADMIN"])("keeps every management action for %s", async (role) => {
    open(role);
    expect(await screen.findByRole("button", { name: /Deprecate/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Register item/ })).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: /Approve School site/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Audit log" })).toBeInTheDocument();
  });

  it("filters the library and clears catalog filters after an empty result", async () => {
    const user = userEvent.setup();
    open("OWNER", "/catalog?q=zzz", []);
    expect(await screen.findByText("No matching items")).toBeInTheDocument();
    const library = await screen.findByRole("list", { name: "Library templates" });
    await user.selectOptions(screen.getByLabelText("Show"), "waiting");
    expect(within(library).getByText("School site")).toBeInTheDocument();
    expect(within(library).queryByText("Clinic site")).not.toBeInTheDocument();
    await user.type(screen.getByLabelText("Find in library"), "bakery");
    expect(screen.getByText(/No library template matches/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Clear search and filters" }));
    expect(screen.getByRole("searchbox", { name: "Search" })).toHaveValue("");
    expect(await screen.findByText("The catalog is empty")).toBeInTheDocument();
  });
});

describe("activityLabel", () => {
  it("uses plain words and falls back to a readable code", () => {
    expect(activityLabel("auth.login")).toBe("Signed in");
    expect(activityLabel("taxonomy.adopt_categories")).toBe("Taxonomy adopt categories");
  });
});
