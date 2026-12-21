import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SsoLinkPanel } from "@/features/security/SsoLinkPanel";

let mfaEnabled = false;
vi.mock("@/lib/auth", () => ({
  useAuth: () => ({
    status: "signed-in",
    owner: { id: "o1", email: "owner@asaa.test", displayName: "Owner", role: "OWNER", mfaEnabled },
  }),
}));

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

type Handler = (init: RequestInit | undefined) => Response;
let routes: Record<string, Handler>;
const assign = vi.fn();

function renderPanel(entry = "/security") {
  const router = createMemoryRouter([{ path: "/security", element: <SsoLinkPanel /> }], { initialEntries: [entry] });
  return render(<RouterProvider router={router} />);
}

beforeEach(() => {
  mfaEnabled = false;
  assign.mockReset();
  vi.stubGlobal("location", { ...window.location, assign });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const key = `${init?.method ?? "GET"} ${url}`;
      const handler = routes[key];
      if (!handler) throw new Error(`unexpected ${key}`);
      return handler(init);
    }),
  );
});

afterEach(() => vi.unstubAllGlobals());

describe("SsoLinkPanel", () => {
  it("confirms the password, then opens the identity provider", async () => {
    let sent: unknown;
    routes = {
      "GET /api/auth/sso/link": () => json({ enabled: true, linked: false }),
      "POST /api/auth/sso/link": (init) => {
        sent = JSON.parse(String(init?.body));
        return json({ url: "https://idp.example/authorize?state=s1" });
      },
    };
    renderPanel();
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText("Current password"), "correct horse battery staple");
    await user.click(screen.getByRole("button", { name: /link single sign-on/i }));
    expect(sent).toEqual({ password: "correct horse battery staple" });
    expect(assign).toHaveBeenCalledWith("https://idp.example/authorize?state=s1");
  });

  it("asks for the authenticator code when MFA is on and shows a wrong password without leaving the page", async () => {
    mfaEnabled = true;
    routes = {
      "GET /api/auth/sso/link": () => json({ enabled: true, linked: false }),
      "POST /api/auth/sso/link": () =>
        json(
          {
            error: {
              code: "VALIDATION_FAILED",
              message: "Confirm it is you to link single sign-on.",
              fields: { password: "Check your password and authenticator code." },
            },
          },
          400,
        ),
    };
    renderPanel();
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText("Current password"), "wrong");
    await user.type(screen.getByLabelText("Authenticator or recovery code"), "123456");
    await user.click(screen.getByRole("button", { name: /link single sign-on/i }));
    expect(await screen.findByText("Confirm it is you to link single sign-on.")).toBeInTheDocument();
    expect(screen.getByText("Check your password and authenticator code.")).toBeInTheDocument();
    expect(assign).not.toHaveBeenCalled();
  });

  it("shows the result of the provider round trip and lets a linked account remove the link", async () => {
    let linked = true;
    routes = {
      "GET /api/auth/sso/link": () => json({ enabled: true, linked }),
      "DELETE /api/auth/sso/link": () => {
        linked = false;
        return new Response(null, { status: 204 });
      },
    };
    renderPanel("/security?sso=linked");
    expect(await screen.findByText(/single sign-on is linked/i)).toBeInTheDocument();
    expect(await screen.findByText("Linked")).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: /remove link/i }));
    expect(await screen.findByLabelText("Current password")).toBeInTheDocument();
  });

  it("explains a conflict and stays hidden when single sign-on is off", async () => {
    routes = { "GET /api/auth/sso/link": () => json({ enabled: true, linked: false }) };
    const { unmount } = renderPanel("/security?sso=link-conflict");
    expect(await screen.findByText(/already linked to another account/i)).toBeInTheDocument();
    unmount();
    routes = { "GET /api/auth/sso/link": () => json({ enabled: false, linked: false }) };
    renderPanel();
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
    await vi.waitFor(() => expect(screen.queryByText("Single sign-on")).toBeNull());
  });
});
