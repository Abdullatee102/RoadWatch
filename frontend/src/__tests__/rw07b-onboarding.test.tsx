import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import { usernameSchema } from "@roadwatch/shared";

const { mockReplace, mockPush, mockRefresh, mockSignUp, mockResend } = vi.hoisted(() => ({
  mockReplace: vi.fn(),
  mockPush: vi.fn(),
  mockRefresh: vi.fn(),
  mockSignUp: vi.fn(),
  mockResend: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    replace: mockReplace,
    push: mockPush,
    refresh: mockRefresh,
  }),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/components/providers/AuthProvider", () => ({
  useAuth: () => ({
    isAuthenticated: false,
    loading: false,
  }),
}));

vi.mock("@/lib/supabase", () => ({
  getSupabaseBrowserClient: () => ({
    auth: {
      signInWithPassword: vi.fn(),
      signInWithOAuth: vi.fn(),
      signUp: mockSignUp,
      resend: mockResend,
      resetPasswordForEmail: vi.fn(),
      updateUser: vi.fn(),
    },
  }),
}));

import LoginPage from "@/app/auth/login/page";
import RegisterPage from "@/app/auth/register/page";
import ForgotPasswordPage from "@/app/auth/forgot-password/page";
import ResetPasswordPage from "@/app/auth/reset-password/page";

describe("RW-07B Authentication UI, Username Validation & Registration Error Handling", () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders visible placeholders, labels, and password visibility toggle on /auth/login", () => {
    render(<LoginPage />);
    expect(screen.getByPlaceholderText("Enter your email address")).toHaveAttribute(
      "autocomplete",
      "email"
    );
    const pwd = screen.getByPlaceholderText("Enter your password");
    expect(pwd).toHaveAttribute("type", "password");
    fireEvent.click(screen.getByRole("button", { name: "Show password" }));
    expect(pwd).toHaveAttribute("type", "text");
    fireEvent.click(screen.getByRole("button", { name: "Hide password" }));
    expect(pwd).toHaveAttribute("type", "password");
  });

  it("renders placeholders and password toggles on /auth/forgot-password and /auth/reset-password", () => {
    render(<ForgotPasswordPage />);
    expect(screen.getByPlaceholderText("Enter your email address")).toHaveAttribute(
      "autocomplete",
      "email"
    );
    cleanup();

    render(<ResetPasswordPage />);
    expect(screen.getByPlaceholderText("Create a new password")).toHaveAttribute(
      "type",
      "password"
    );
    expect(screen.getByPlaceholderText("Re-enter your password")).toHaveAttribute(
      "type",
      "password"
    );
    expect(screen.getAllByRole("button", { name: "Show password" })).toHaveLength(2);
  });

  it("validates, normalizes, and blocks reserved usernames in shared usernameSchema", () => {
    expect(usernameSchema.parse("  Opeyemi_01  ")).toBe("opeyemi_01");
    expect(usernameSchema.safeParse("ab").success).toBe(false);
    expect(usernameSchema.safeParse("bad-name!").success).toBe(false);
    const reserved = usernameSchema.safeParse("Admin");
    expect(reserved.success).toBe(false);
    if (!reserved.success) {
      expect(reserved.error.issues[0]?.message).toContain("reserved");
    }
  });

  it("blocks reserved username in /auth/register before calling signUp", async () => {
    render(<RegisterPage />);
    fireEvent.change(screen.getByPlaceholderText("Enter your display name"), {
      target: { value: "Opeyemi" },
    });
    fireEvent.change(screen.getByPlaceholderText("Choose a unique username"), {
      target: { value: "admin" },
    });
    fireEvent.change(screen.getByPlaceholderText("Enter your email address"), {
      target: { value: "user@example.com" },
    });
    fireEvent.change(screen.getByPlaceholderText("Create a password (8+ characters)"), {
      target: { value: "StrongPass123" },
    });
    fireEvent.click(screen.getByRole("button", { name: /create account/i }));

    await waitFor(() => {
      expect(
        screen.getByText("This username is reserved. Please choose another.")
      ).toBeInTheDocument();
    });
    expect(mockSignUp).not.toHaveBeenCalled();
  });

  it("normalizes username to lowercase on registration and handles duplicate username error", async () => {
    mockSignUp.mockResolvedValue({
      data: { user: null, session: null },
      error: { message: "duplicate key value violates unique constraint profiles_username_key" },
    });

    render(<RegisterPage />);
    fireEvent.change(screen.getByPlaceholderText("Enter your display name"), {
      target: { value: "Opeyemi" },
    });
    fireEvent.change(screen.getByPlaceholderText("Choose a unique username"), {
      target: { value: "Opeyemi_01" },
    });
    fireEvent.change(screen.getByPlaceholderText("Enter your email address"), {
      target: { value: "user@example.com" },
    });
    fireEvent.change(screen.getByPlaceholderText("Create a password (8+ characters)"), {
      target: { value: "StrongPass123" },
    });
    fireEvent.click(screen.getByRole("button", { name: /create account/i }));

    await waitFor(() => {
      expect(mockSignUp).toHaveBeenCalledWith(
        expect.objectContaining({
          options: expect.objectContaining({
            data: { display_name: "Opeyemi", username: "opeyemi_01" },
          }),
        })
      );
      expect(
        screen.getByText("This username is already taken. Please choose another.")
      ).toBeInTheDocument();
    });
  });

  it("offers resend verification recovery when SMTP confirmation email fails without claiming email was sent", async () => {
    mockSignUp.mockResolvedValue({
      data: { user: null, session: null },
      error: { message: "Error sending confirmation email" },
    });
    mockResend.mockResolvedValue({ error: null });

    render(<RegisterPage />);
    fireEvent.change(screen.getByPlaceholderText("Enter your display name"), {
      target: { value: "Opeyemi" },
    });
    fireEvent.change(screen.getByPlaceholderText("Choose a unique username"), {
      target: { value: "opeyemi_02" },
    });
    fireEvent.change(screen.getByPlaceholderText("Enter your email address"), {
      target: { value: "opeyemi@example.com" },
    });
    fireEvent.change(screen.getByPlaceholderText("Create a password (8+ characters)"), {
      target: { value: "StrongPass123" },
    });
    fireEvent.click(screen.getByRole("button", { name: /create account/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/we could not send the verification email right now/i)
      ).toBeInTheDocument();
    });
    expect(screen.queryByText(/we sent a verification link/i)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /resend verification email/i }));
    await waitFor(() => {
      expect(mockResend).toHaveBeenCalledTimes(1);
    });
  });

  it("handles Supabase GoTrue 'Database error saving new user' without claiming success", async () => {
    mockSignUp.mockResolvedValue({
      data: { user: null, session: null },
      error: { message: "Database error saving new user" },
    });

    render(<RegisterPage />);
    fireEvent.change(screen.getByPlaceholderText("Enter your display name"), {
      target: { value: "Opeyemi" },
    });
    fireEvent.change(screen.getByPlaceholderText("Choose a unique username"), {
      target: { value: "opeyemi_03" },
    });
    fireEvent.change(screen.getByPlaceholderText("Enter your email address"), {
      target: { value: "opeyemi3@example.com" },
    });
    fireEvent.change(screen.getByPlaceholderText("Create a password (8+ characters)"), {
      target: { value: "StrongPass123" },
    });
    fireEvent.click(screen.getByRole("button", { name: /create account/i }));

    await waitFor(() => {
      expect(
        screen.getByText(
          /unable to complete registration\. your chosen username may already be taken/i
        )
      ).toBeInTheDocument();
    });
    expect(screen.queryByText(/check your email/i)).not.toBeInTheDocument();
  });
});
