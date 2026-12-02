"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, type FormEvent } from "react";
import { AuthCard, GoogleAuthButton } from "@/components/auth/AuthCard";
import { useAuth } from "@/components/providers/AuthProvider";
import { ErrorBanner, LoadingSkeleton } from "@/components/ui/StateViews";
import { getSupabaseBrowserClient } from "@/lib/supabase";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isAuthenticated, loading: authLoading } = useAuth();
  const callbackError = searchParams.get("error");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(callbackError);

  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      router.replace("/dashboard");
    }
  }, [authLoading, isAuthenticated, router]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error: signInErr } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (signInErr) {
        setError(signInErr.message);
        setSubmitting(false);
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error while signing in. Please try again.");
      setSubmitting(false);
    }
  };

  return (
    <AuthCard
      title="Sign in to RoadWatch"
      subtitle="Access hazard reporting and your Ogbomoso activity."
    >
      <div className="space-y-5">
        <GoogleAuthButton label="Sign in with Google" />

        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-[var(--border-default)]" />
          <span className="mx-3 shrink text-xs font-medium text-[var(--text-muted)]">
            or with email
          </span>
          <div className="flex-grow border-t border-[var(--border-default)]" />
        </div>

        {error ? <ErrorBanner message={error} /> : null}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div>
            <label
              htmlFor="login-email"
              className="block text-sm font-medium text-[var(--text-primary)]"
            >
              Email address
            </label>
            <input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[#123D56] focus:outline-none dark:focus:border-[#24B6A5]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="login-password"
                className="block text-sm font-medium text-[var(--text-primary)]"
              >
                Password
              </label>
              <Link
                href="/auth/forgot-password"
                className="text-xs font-semibold text-[#198E80] hover:underline dark:text-[#24B6A5]"
              >
                Forgot password?
              </Link>
            </div>
            <input
              id="login-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[#123D56] focus:outline-none dark:focus:border-[#24B6A5]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="min-h-[44px] w-full rounded-lg bg-[#123D56] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0D2E42] disabled:opacity-60 dark:bg-[#24B6A5] dark:text-[#06201D]"
          >
            {submitting ? "Signing in..." : "Sign in"}
          </button>
        </form>

        <p className="text-center text-sm text-[var(--text-secondary)]">
          New to RoadWatch?{" "}
          <Link
            href="/auth/register"
            className="font-semibold text-[#198E80] hover:underline dark:text-[#24B6A5]"
          >
            Create an account
          </Link>
        </p>
      </div>
    </AuthCard>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <AuthCard title="Sign in to RoadWatch" subtitle="Loading...">
          <LoadingSkeleton rows={2} />
        </AuthCard>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
