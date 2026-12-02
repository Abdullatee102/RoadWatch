"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { CheckCircle2 } from "lucide-react";
import { usernameSchema } from "@roadwatch/shared";
import { AuthCard, GoogleAuthButton, PasswordInput } from "@/components/auth/AuthCard";
import { useAuth } from "@/components/providers/AuthProvider";
import { ErrorBanner } from "@/components/ui/StateViews";
import { getSupabaseBrowserClient } from "@/lib/supabase";

function classifySignUpError(message: string): {
  userMessage: string;
  emailDeliveryFailed: boolean;
} {
  const lower = message.toLowerCase();
  if (lower.includes("sending confirmation email") || lower.includes("smtp")) {
    return {
      userMessage:
        "We could not send the verification email right now due to a server email configuration issue. Please try resending the verification link below or continue with Google.",
      emailDeliveryFailed: true,
    };
  }
  if (lower.includes("rate limit") || lower.includes("too many")) {
    return {
      userMessage: "Too many registration attempts. Please wait a few minutes and try again.",
      emailDeliveryFailed: false,
    };
  }
  if (lower.includes("invalid") && lower.includes("email")) {
    return {
      userMessage: "Please enter a valid email address.",
      emailDeliveryFailed: false,
    };
  }
  if (
    lower.includes("profiles_username_key") ||
    lower.includes("username") ||
    lower.includes("23505")
  ) {
    return {
      userMessage: "This username is already taken. Please choose another.",
      emailDeliveryFailed: false,
    };
  }
  if (lower.includes("database error saving new user")) {
    return {
      userMessage:
        "Unable to complete registration. Your chosen username may already be taken or invalid—please try another username.",
      emailDeliveryFailed: false,
    };
  }
  return { userMessage: message, emailDeliveryFailed: false };
}

export default function RegisterPage() {
  const router = useRouter();
  const { isAuthenticated, loading: authLoading } = useAuth();
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [emailDeliveryFailed, setEmailDeliveryFailed] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendMessage, setResendMessage] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      router.replace("/dashboard");
    }
  }, [authLoading, isAuthenticated, router]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setEmailDeliveryFailed(false);
    setResendMessage(null);
    setResendError(null);

    const parsedUsername = usernameSchema.safeParse(username);
    if (!parsedUsername.success) {
      setError(parsedUsername.error.issues[0]?.message ?? "Please enter a valid username.");
      return;
    }

    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    setSubmitting(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const normalizedEmail = email.trim();
      const { data, error: signUpErr } = await supabase.auth.signUp({
        email: normalizedEmail,
        password,
        options: {
          data: {
            display_name: displayName.trim(),
            username: parsedUsername.data,
          },
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (signUpErr) {
        const classified = classifySignUpError(signUpErr.message);
        setError(classified.userMessage);
        setEmailDeliveryFailed(classified.emailDeliveryFailed);
        return;
      }

      if (data.session) {
        router.replace("/dashboard");
        router.refresh();
        return;
      }

      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        setError(
          "An account with this email may already exist. Please sign in or reset your password."
        );
        return;
      }

      if (!data.user) {
        setError("Registration did not return a user record. Please try again.");
        return;
      }

      setCompleted(true);
    } catch {
      setError("Network error during registration. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (resending) return;
    setResending(true);
    setResendMessage(null);
    setResendError(null);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error: resendErr } = await supabase.auth.resend({
        type: "signup",
        email: email.trim(),
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (resendErr) {
        setResendError(resendErr.message);
        return;
      }
      setResendMessage("A new verification email has been sent.");
    } catch {
      setResendError("Network error while resending verification email.");
    } finally {
      setResending(false);
    }
  };

  if (completed) {
    return (
      <AuthCard
        title="Check your email"
        subtitle="Confirm your email address to activate your account."
      >
        <div className="space-y-4 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-[#198E80] dark:text-[#24B6A5]" />
          <p className="text-sm text-[var(--text-secondary)]">
            We sent a verification link to{" "}
            <span className="font-semibold text-[var(--text-primary)]">{email.trim()}</span>.
          </p>
          {resendError && <ErrorBanner message={resendError} />}
          {resendMessage && (
            <p className="rounded-lg bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
              {resendMessage}
            </p>
          )}
          <button
            type="button"
            disabled={resending}
            onClick={() => void handleResend()}
            className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg border border-[var(--border-subtle)] px-4 py-2.5 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] disabled:opacity-60"
          >
            {resending ? "Resending..." : "Resend verification email"}
          </button>
          <Link
            href="/auth/login"
            className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg bg-[#123D56] px-4 py-2.5 text-sm font-semibold text-white dark:bg-[#24B6A5] dark:text-[#06201D]"
          >
            Back to sign in
          </Link>
        </div>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Create your account"
      subtitle="Join the Ogbomoso road-condition reporting network."
    >
      <div className="space-y-5">
        <GoogleAuthButton label="Sign up with Google" />

        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-[var(--border-default)]" />
          <span className="mx-3 shrink text-xs font-medium text-[var(--text-muted)]">
            or with email
          </span>
          <div className="flex-grow border-t border-[var(--border-default)]" />
        </div>

        {error ? (
          <div className="space-y-3">
            <ErrorBanner message={error} />
            {emailDeliveryFailed && email.trim() ? (
              <div className="space-y-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3 text-center">
                {resendError ? <ErrorBanner message={resendError} /> : null}
                {resendMessage ? (
                  <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
                    {resendMessage}
                  </p>
                ) : null}
                <button
                  type="button"
                  disabled={resending}
                  onClick={() => void handleResend()}
                  className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-card)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] disabled:opacity-60"
                >
                  {resending ? "Resending..." : "Resend verification email"}
                </button>
              </div>
            ) : null}
          </div>
        ) : null}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div>
            <label
              htmlFor="reg-name"
              className="block text-sm font-medium text-[var(--text-primary)]"
            >
              Display name
            </label>
            <input
              id="reg-name"
              type="text"
              required
              minLength={2}
              maxLength={80}
              autoComplete="name"
              placeholder="Enter your display name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[#123D56] focus:outline-none dark:focus:border-[#24B6A5]"
            />
          </div>

          <div>
            <label
              htmlFor="reg-username"
              className="block text-sm font-medium text-[var(--text-primary)]"
            >
              Username
            </label>
            <input
              id="reg-username"
              type="text"
              required
              minLength={3}
              maxLength={30}
              autoComplete="username"
              placeholder="Choose a unique username"
              value={username}
              onChange={(e) => setUsername(e.target.value.toLowerCase())}
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[#123D56] focus:outline-none dark:focus:border-[#24B6A5]"
            />
          </div>

          <div>
            <label
              htmlFor="reg-email"
              className="block text-sm font-medium text-[var(--text-primary)]"
            >
              Email address
            </label>
            <input
              id="reg-email"
              type="email"
              required
              autoComplete="email"
              placeholder="Enter your email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[#123D56] focus:outline-none dark:focus:border-[#24B6A5]"
            />
          </div>

          <div>
            <label
              htmlFor="reg-password"
              className="block text-sm font-medium text-[var(--text-primary)]"
            >
              Password (minimum 8 characters)
            </label>
            <PasswordInput
              id="reg-password"
              required
              minLength={8}
              autoComplete="new-password"
              placeholder="Create a password (8+ characters)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="min-h-[44px] w-full rounded-lg bg-[#123D56] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0D2E42] disabled:opacity-60 dark:bg-[#24B6A5] dark:text-[#06201D]"
          >
            {submitting ? "Creating account..." : "Create account"}
          </button>
        </form>

        <p className="text-center text-sm text-[var(--text-secondary)]">
          Already have an account?{" "}
          <Link
            href="/auth/login"
            className="font-semibold text-[#198E80] hover:underline dark:text-[#24B6A5]"
          >
            Sign in
          </Link>
        </p>
      </div>
    </AuthCard>
  );
}
