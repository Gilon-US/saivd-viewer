/** @jest-environment node */
import {NextRequest} from "next/server";
import {updateSession} from "@/utils/supabase/middleware";

type Lookup = {data: {role: string} | null; error: {message: string} | null};
const state: {user: {id: string; email: string} | null; lookup: Lookup; refresh: boolean; lookups: number} = {
  user: null,
  lookup: {data: null, error: null},
  refresh: false,
  lookups: 0,
};

jest.mock("@supabase/ssr", () => ({
  createServerClient: (
    _url: string,
    _key: string,
    {cookies}: {cookies: {setAll: (c: {name: string; value: string; options: object}[]) => void}},
  ) => ({
    auth: {
      getUser: async () => {
        if (state.refresh) cookies.setAll([{name: "sb-token", value: "fresh", options: {path: "/"}}]);
        return {data: {user: state.user}};
      },
    },
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => {
            state.lookups++;
            return state.lookup;
          },
        }),
      }),
    }),
  }),
}));

const visit = async (path: string) => {
  const res = await updateSession(new NextRequest(`https://viewer.saivd.io${path}`));
  const location = res.headers.get("location");
  return {res, status: res.status, to: location && location.replace("https://viewer.saivd.io", "")};
};
const as = (role: string | null, email = "a@b.co") => {
  state.user = {id: "u1", email};
  state.lookup = {data: role ? {role} : null, error: null};
};

beforeEach(() => {
  state.user = null;
  state.lookup = {data: null, error: null};
  state.refresh = false;
  state.lookups = 0;
});

it("sends signed-out visitors to login and remembers the page", async () => {
  expect((await visit("/artists/videos")).to).toBe("/login?redirectTo=%2Fartists%2Fvideos");
  expect((await visit("/dashboard/videos")).to).toBe("/login?redirectTo=%2Fdashboard%2Fvideos");
  expect((await visit("/")).to).toBe("/login");
  expect((await visit("/login")).to).toBeNull();
  expect((await visit("/api/videos")).status).toBe(401);
});

it.each(["/", "/login", "/register"])("sends signed-in users from %s to their role's home", async (path) => {
  as("user");
  expect((await visit(path)).to).toBe("/dashboard/videos");
  as("artist");
  expect((await visit(path)).to).toBe("/artists");
  as(null);
  expect((await visit(path)).to).toBe("/dashboard/videos");
});

it("keeps the query string when it moves a user between UIs", async () => {
  as("artist");
  expect((await visit("/dashboard/videos?page=2")).to).toBe("/artists/videos?page=2");
});

it("always treats the bootstrap superuser as a viewer, without a role lookup", async () => {
  as("artist", "elon@saivd.io");
  expect((await visit("/dashboard/settings/users")).to).toBeNull();
  expect((await visit("/artists")).to).toBe("/dashboard/videos");
  expect(state.lookups).toBe(0);
});

it("does not move anyone when the role lookup fails", async () => {
  as("artist");
  state.lookup = {data: null, error: {message: "timeout"}};
  expect((await visit("/artists/videos")).to).toBeNull();
  expect((await visit("/dashboard/videos")).to).toBeNull();
  expect((await visit("/")).to).toBe("/dashboard/videos");
});

it("carries refreshed session cookies on role redirects", async () => {
  as("artist");
  state.refresh = true;
  const {res, to} = await visit("/dashboard/videos");
  expect(to).toBe("/artists/videos");
  expect(res.cookies.get("sb-token")?.value).toBe("fresh");
});

it("does not look up the role for API calls", async () => {
  as("artist");
  expect((await visit("/api/videos")).to).toBeNull();
  expect(state.lookups).toBe(0);
});
