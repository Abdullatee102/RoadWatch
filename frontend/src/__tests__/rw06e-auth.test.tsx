import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import { NextRequest } from "next/server";

const {
  mockReplace,
  mockRefresh,
  mockGetSession,
  mockOnAuthStateChange,
  mockSignOut,
  mockSignUp,
  mockResend,
  mockApiRequest,
  mockExchangeCodeForSession,
  mockVerifyOtp,
} = vi.hoisted(() => ({
  mockReplace: vi.fn(),
  mockRefresh: vi.fn(),
  mockGetSession: vi.fn(),
  mockOnAuthStateChange: vi.fn(),
  mockSignOut: vi.fn(),
  mockSignUp: vi.fn(),
  mockResend: vi.fn(),
  mockApiRequest: vi.fn(),
  mockExchangeCodeForSession: vi.fn(),
  mockVerifyOtp: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    replace: mockReplace,
    refresh: mockRefresh,
    push: vi.fn(),
  }),
}));

vi.mock("@/lib/supabase", () => ({
  getSupabaseBrowserClient: () => ({
    auth: {
      getSession: mockGetSession,
      onAuthStateChange: mockOnAuthStateChange,
      signOut: mockSignOut,
      signUp: mockSignUp,
      resend: mockResend,
    },
  }),
}));

vi.mock("@/lib/apiClient", () => {
  class ApiClientError extends Error {
    status: number;
    code: string;
    details?: unknown;

    constructor(status: number, code: string, message: string, details?: unknown) {
      super(message);
      this.name = "ApiClientError";
      this.status = status;
      this.code = code;
      this.details = details;
    }
  }

  return {
    ApiClientError,
    apiRequest: (...args: unknown[]) => mockApiRequest(...args),
  };
});

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({
    auth: {
      exchangeCodeForSession: mockExchangeCodeForSession,
      verifyOtp: mockVerifyOtp,
    },
  }),
}));

import { AuthProvider, useAuth } from "@/components/providers/AuthProvider";
import RegisterPage from "@/app/auth/register/page";
import { ApiClientError } from "@/lib/apiClient";

function AuthProbe() {
  const auth = useAuth();
  return (
    <div>
      <span data-testid="authenticated">{String(auth.isAuthenticated)}</span>
      <span data-testid="profile-status">{auth.profileStatus}</span>
      <span data-testid="profile-error">{auth.profileError ?? ""}</span>
      <span data-testid="is-moderator">{String(auth.isModerator)}</span>
    </div>
  );
}

const sampleSession = {
  access_token: "test-jwt",
  user: { id: "user-1", email: "user@example.com" },
};

describe("RW-06E Authentication, Registration & Callback Flows", () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    vi.clearAllMocks();
    mockOnAuthStateChange.mockReturnValue({
      data: { subscription: { unsubscribe: vi.fn() } },
    });
    mockGetSession.mockResolvedValue({ data: { session: null } });
  });

  it("keeps Supabase session authenticated when backend /me returns 503 DATABASE_UNAVAILABLE", async () => {
    mockGetSession.mockResolvedValue({ data: { session: sampleSession } });
    mockApiRequest.mockRejectedValue(
      new ApiClientError(503, "DATABASE_UNAVAILABLE", "Database service temporarily unavailable.")
    );

    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId("profile-status")).toHaveTextContent("network_error");
    });
    expect(screen.getByTestId("authenticated")).toHaveTextContent("true");
    expect(screen.getByTestId("profile-error")).toHaveTextContent(
      "Database service temporarily unavailable."
    );
  });

  it("distinguishes missing backend profile (403 PROFILE_NOT_FOUND) from logged-out state", async () => {
    mockGetSession.mockResolvedValue({ data: { session: sampleSession } });
    mockApiRequest.mockRejectedValue(
      new ApiClientError(403, "PROFILE_NOT_FOUND", "User profile record not found.")
    );

    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId("profile-status")).toHaveTextContent("missing_profile");
    });
    expect(screen.getByTestId("authenticated")).toHaveTextContent("true");
  });

  it("loads backend profile and moderator role when /me succeeds", async () => {
    mockGetSession.mockResolvedValue({ data: { session: sampleSession } });
    mockApiRequest.mockResolvedValue({
      data: {
        profile: { id: "user-1", display_name: "Mod", account_status: "active" },
        roles: ["moderator"],
        permissions: ["moderation:review_reports"],
        unreadNotifications: 2,
      },
    });

    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId("profile-status")).toHaveTextContent("loaded");
    });
    expect(screen.getByTestId("authenticated")).toHaveTextContent("true");
    expect(screen.getByTestId("is-moderator")).toHaveTextContent("true");
  });

  it("displays signUp error when confirmation email delivery fails", async () => {
    mockSignUp.mockResolvedValue({
      data: { user: null, session: null },
      error: { message: "Error sending confirmation email" },
    });

    render(
      <AuthProvider>
        <RegisterPage />
      </AuthProvider>
    );
    fireEvent.change(screen.getByLabelText("Display name"), {
      target: { value: "Test User" },
    });
    fireEvent.change(screen.getByLabelText("Username"), {
      target: { value: "testuser_01" },
    });
    fireEvent.change(screen.getByLabelText("Email address"), {
      target: { value: "test@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Password (minimum 8 characters)"), {
      target: { value: "StrongPass123" },
    });
    fireEvent.click(screen.getByRole("button", { name: /create account/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/we could not send the verification email right now/i)
      ).toBeInTheDocument();
    });
  });

  it("handles already-registered email (empty identities) without falsely claiming email was sent", async () => {
    mockSignUp.mockResolvedValue({
      data: { user: { id: "u1", identities: [] }, session: null },
      error: null,
    });

    render(
      <AuthProvider>
        <RegisterPage />
      </AuthProvider>
    );
    fireEvent.change(screen.getByLabelText("Display name"), {
      target: { value: "Test User" },
    });
    fireEvent.change(screen.getByLabelText("Username"), {
      target: { value: "testuser_02" },
    });
    fireEvent.change(screen.getByLabelText("Email address"), {
      target: { value: "existing@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Password (minimum 8 characters)"), {
      target: { value: "StrongPass123" },
    });
    fireEvent.click(screen.getByRole("button", { name: /create account/i }));

    await waitFor(() => {
      expect(
        screen.getByText(
          "An account with this email may already exist. Please sign in or reset your password."
        )
      ).toBeInTheDocument();
    });
  });

  it("redirects immediately when signUp returns an active session", async () => {
    mockSignUp.mockResolvedValue({
      data: { user: { id: "u1", identities: [{ id: "id1" }] }, session: sampleSession },
      error: null,
    });

    render(
      <AuthProvider>
        <RegisterPage />
      </AuthProvider>
    );
    fireEvent.change(screen.getByLabelText("Display name"), {
      target: { value: "Test User" },
    });
    fireEvent.change(screen.getByLabelText("Username"), {
      target: { value: "testuser_03" },
    });
    fireEvent.change(screen.getByLabelText("Email address"), {
      target: { value: "new@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Password (minimum 8 characters)"), {
      target: { value: "StrongPass123" },
    });
    fireEvent.click(screen.getByRole("button", { name: /create account/i }));

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith("/dashboard");
    });
  });

  it("shows confirmation screen and supports resending verification email", async () => {
    mockSignUp.mockResolvedValue({
      data: { user: { id: "u1", identities: [{ id: "id1" }] }, session: null },
      error: null,
    });
    mockResend.mockResolvedValue({ error: null });

    render(
      <AuthProvider>
        <RegisterPage />
      </AuthProvider>
    );
    fireEvent.change(screen.getByLabelText("Display name"), {
      target: { value: "Test User" },
    });
    fireEvent.change(screen.getByLabelText("Username"), {
      target: { value: "testuser_04" },
    });
    fireEvent.change(screen.getByLabelText("Email address"), {
      target: { value: "verify@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Password (minimum 8 characters)"), {
      target: { value: "StrongPass123" },
    });
    fireEvent.click(screen.getByRole("button", { name: /create account/i }));

    await waitFor(() => {
      expect(screen.getByText("Check your email")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /resend verification email/i }));
    await waitFor(() => {
      expect(mockResend).toHaveBeenCalledWith(
        expect.objectContaining({ type: "signup", email: "verify@example.com" })
      );
      expect(screen.getByText("A new verification email has been sent.")).toBeInTheDocument();
    });
  });

  it("exchanges PKCE code in /auth/callback and redirects to safe next path", async () => {
    mockExchangeCodeForSession.mockResolvedValue({ error: null });
    const { GET } = await import("@/app/auth/callback/route");

    const req = new NextRequest(
      "http://localhost:3000/auth/callback?code=pkce-code&next=/moderation"
    );
    const res = await GET(req);

    expect(mockExchangeCodeForSession).toHaveBeenCalledWith("pkce-code");
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3000/moderation");
  });

  it("redirects /auth/callback to /auth/login with error when code is missing", async () => {
    const { GET } = await import("@/app/auth/callback/route");

    const req = new NextRequest("http://localhost:3000/auth/callback");
    const res = await GET(req);

    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toContain("http://localhost:3000/auth/login?error=");
  });
});
