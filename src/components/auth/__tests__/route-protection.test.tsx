/**
 * @jest-environment ./jest-environment-jsdom-fetch.js
 */
/**
 * Route Protection Tests
 *
 * This file contains tests for route protection functionality.
 * Run these tests with: npm test route-protection
 */

import {render, screen, waitFor} from "@testing-library/react";
import {NextRequest} from "next/server";
import {AuthGuard} from "../AuthGuard";
import {middleware} from "@/middleware";
import {useAuth} from "@/contexts/AuthContext";
import {supabase} from "@/lib/supabase";
import {hardRedirect} from "@/lib/hard-redirect";

jest.mock("@/lib/supabase", () => ({
  supabase: {
    auth: {
      getSession: jest.fn(),
      onAuthStateChange: jest.fn().mockReturnValue({
        data: {subscription: {unsubscribe: jest.fn()}},
      }),
    },
  },
}));

jest.mock("@/contexts/AuthContext", () => ({
  useAuth: jest.fn(),
  AuthProvider: ({children}: {children: React.ReactNode}) => <div>{children}</div>,
}));

jest.mock("@/lib/hard-redirect", () => ({
  hardRedirect: jest.fn(),
}));

type Lookup = {data: {role: string} | null; error: {message: string} | null};
const middlewareState: {user: {id: string; email: string} | null; lookup: Lookup} = {
  user: null,
  lookup: {data: {role: "user"}, error: null},
};

jest.mock("@supabase/ssr", () => ({
  createServerClient: () => ({
    auth: {
      getUser: async () => ({data: {user: middlewareState.user}}),
    },
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => middlewareState.lookup,
        }),
      }),
    }),
  }),
}));

describe("Route Protection", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    middlewareState.user = null;
    middlewareState.lookup = {data: {role: "user"}, error: null};
    (supabase.auth.getSession as jest.Mock).mockResolvedValue({data: {session: null}});
    window.history.replaceState({}, "", "/dashboard");
  });

  describe("AuthGuard Component", () => {
    it("shows loading state when authentication is in progress", () => {
      (useAuth as jest.Mock).mockReturnValue({
        user: null,
        loading: true,
        refreshSession: jest.fn(),
      });

      render(
        <AuthGuard>
          <div>Protected Content</div>
        </AuthGuard>,
      );

      expect(screen.queryByText("Protected Content")).not.toBeInTheDocument();
    });

    it("redirects unauthenticated users", async () => {
      (useAuth as jest.Mock).mockReturnValue({
        user: null,
        loading: false,
        refreshSession: jest.fn(),
      });
      (supabase.auth.getSession as jest.Mock).mockResolvedValue({data: {session: null}});

      render(
        <AuthGuard>
          <div>Protected Content</div>
        </AuthGuard>,
      );

      await waitFor(() => {
        expect(screen.queryByText("Protected Content")).not.toBeInTheDocument();
        expect(hardRedirect).toHaveBeenCalledWith(expect.stringContaining("/login"));
      });
    });

    it("renders children for authenticated users", async () => {
      (useAuth as jest.Mock).mockReturnValue({
        user: {id: "123", email: "user@example.com"},
        loading: false,
        refreshSession: jest.fn(),
      });
      (supabase.auth.getSession as jest.Mock).mockResolvedValue({
        data: {session: {user: {id: "123"}}},
      });

      render(
        <AuthGuard>
          <div>Protected Content</div>
        </AuthGuard>,
      );

      await waitFor(() => {
        expect(screen.getByText("Protected Content")).toBeInTheDocument();
      });
    });
  });

  describe("Next.js Middleware", () => {
    it("allows authenticated users to access protected routes", async () => {
      middlewareState.user = {id: "123", email: "user@example.com"};
      middlewareState.lookup = {data: {role: "user"}, error: null};

      const req = new NextRequest("https://viewer.saivd.io/dashboard");
      const res = await middleware(req);

      expect(res.status).toBe(200);
      expect(res.headers.get("location")).toBeNull();
    });

    it("redirects unauthenticated users from protected routes", async () => {
      middlewareState.user = null;

      const req = new NextRequest("https://viewer.saivd.io/dashboard");
      const res = await middleware(req);

      expect(res.status).toBeGreaterThanOrEqual(300);
      expect(res.headers.get("location")).toContain("/login");
    });

    it("returns 401 for unauthenticated API requests", async () => {
      middlewareState.user = null;

      const req = new NextRequest("https://viewer.saivd.io/api/videos");
      const res = await middleware(req);
      const body = await res.json();

      expect(res.status).toBe(401);
      expect(body).toEqual(
        expect.objectContaining({
          success: false,
          error: expect.objectContaining({
            code: "unauthorized",
          }),
        }),
      );
    });
  });
});
