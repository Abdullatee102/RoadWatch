import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import { NextRequest } from "next/server";

const { mockReplace, mockPush, mockRefresh, mockSignOut, mockGetUser } = vi.hoisted(() => ({
  mockReplace: vi.fn(),
  mockPush: vi.fn(),
  mockRefresh: vi.fn(),
  mockSignOut: vi.fn(),
  mockGetUser: vi.fn(),
}));

const mockAuthState = {
  session: null as unknown,
  user: null as { id: string; email?: string } | null,
  me: null as {
    profile: { id: string; display_name: string };
    roles: string[];
    permissions: string[];
    unreadNotifications: number;
  } | null,
  loading: false,
  profileLoading: false,
  profileStatus: "idle",
  profileError: null,
  authError: null,
  isAuthenticated: false,
  isModerator: false,
  isAdmin: false,
  isSuperAdmin: false,
  hasRole: () => false,
  refreshMe: async () => {},
  signOut: mockSignOut,
};

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({
    replace: mockReplace,
    push: mockPush,
    refresh: mockRefresh,
  }),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/components/providers/AuthProvider", () => ({
  useAuth: () => mockAuthState,
}));

vi.mock("@/components/providers/ThemeProvider", () => ({
  useTheme: () => ({
    mode: "light",
    resolvedTheme: "light",
    setMode: vi.fn(),
  }),
}));

vi.mock("@/lib/supabase", () => ({
  getSupabaseBrowserClient: () => ({
    auth: {
      signInWithPassword: vi.fn(),
      signUp: vi.fn(),
      signInWithOAuth: vi.fn(),
    },
  }),
}));

vi.mock("@supabase/ssr", () => ({
  createServerClient: () => ({
    auth: {
      getUser: mockGetUser,
    },
  }),
}));

vi.mock("@/lib/env", () => ({
  env: {
    NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "test-key",
  },
}));

import { AppShell } from "@/components/layout/AppShell";
import LoginPage from "@/app/auth/login/page";
import RegisterPage from "@/app/auth/register/page";
import { middleware } from "@/middleware";

describe("RW-07 Authentication-Aware Navigation & Route Guards", () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    vi.clearAllMocks();
    Object.assign(mockAuthState, {
      session: null,
      user: null,
      me: null,
      loading: false,
      isAuthenticated: false,
      isModerator: false,
      isAdmin: false,
      isSuperAdmin: false,
    });
  });

  it("shows guest navigation and hides Dashboard/Account menu for unauthenticated visitors", () => {
    render(
      <AppShell>
        <div>Body</div>
      </AppShell>
    );

    expect(screen.getAllByText("Sign in").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Create account").length).toBeGreaterThan(0);
    expect(screen.queryByRole("button", { name: "Account menu" })).not.toBeInTheDocument();
    expect(screen.queryByText("Moderation")).not.toBeInTheDocument();
    expect(screen.queryByText("Admin")).not.toBeInTheDocument();
  });

  it("hides Sign in/Create account and renders profile menu with sign out for registered users", async () => {
    Object.assign(mockAuthState, {
      isAuthenticated: true,
      user: { id: "u1", email: "user@example.com" },
      me: {
        profile: { id: "u1", display_name: "Abdullateef Popoola" },
        roles: ["registered_user"],
        permissions: ["hazard:read_public"],
        unreadNotifications: 3,
      },
    });

    render(
      <AppShell>
        <div>Body</div>
      </AppShell>
    );

    expect(screen.queryByText("Sign in")).not.toBeInTheDocument();
    expect(screen.queryByText("Create account")).not.toBeInTheDocument();
    expect(screen.queryByText("Moderation")).not.toBeInTheDocument();
    expect(screen.queryByText("Admin")).not.toBeInTheDocument();

    const accountBtn = screen.getByRole("button", { name: "Account menu" });
    expect(accountBtn).toHaveTextContent("AP");
    fireEvent.click(accountBtn);

    expect(screen.getByText("Registered User")).toBeInTheDocument();
    const signOutBtn = screen.getByRole("menuitem", { name: /sign out/i });
    fireEvent.click(signOutBtn);
    await waitFor(() => {
      expect(mockSignOut).toHaveBeenCalledTimes(1);
    });
  });

  it("shows role-aware navigation for moderators and super administrators", () => {
    Object.assign(mockAuthState, {
      isAuthenticated: true,
      isModerator: true,
      isAdmin: true,
      isSuperAdmin: true,
      user: { id: "u1", email: "admin@example.com" },
      me: {
        profile: { id: "u1", display_name: "Admin User" },
        roles: ["super_administrator", "registered_user"],
        permissions: ["admin:manage_users"],
        unreadNotifications: 0,
      },
    });

    render(
      <AppShell>
        <div>Body</div>
      </AppShell>
    );

    expect(screen.getByText("Moderation")).toBeInTheDocument();
    expect(screen.getByText("Admin")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Account menu" }));
    expect(screen.getByText("Super Administrator")).toBeInTheDocument();
  });

  it("redirects already-authenticated users visiting /auth/login or /auth/register to /dashboard", async () => {
    Object.assign(mockAuthState, { isAuthenticated: true, loading: false });

    render(<LoginPage />);
    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith("/dashboard");
    });

    mockReplace.mockClear();
    cleanup();

    render(<RegisterPage />);
    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith("/dashboard");
    });
  });

  it("middleware redirects authenticated users on /auth/login to /dashboard but allows /auth/reset-password", async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: "u1" } } });

    const loginRes = await middleware(
      new NextRequest("https://road-watch-ox42.vercel.app/auth/login")
    );
    expect(loginRes.status).toBe(307);
    expect(loginRes.headers.get("location")).toBe("https://road-watch-ox42.vercel.app/dashboard");

    const resetRes = await middleware(
      new NextRequest("https://road-watch-ox42.vercel.app/auth/reset-password")
    );
    expect(resetRes.status).toBe(200);
  });
});
