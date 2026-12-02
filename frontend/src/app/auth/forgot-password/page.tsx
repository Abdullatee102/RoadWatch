"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { CheckCircle2 } from "lucide-react";
import { AuthCard } from "@/components/auth/AuthCard";
import { ErrorBanner } from "@/components/ui/StateViews";
import { getSupabaseBrowserClient } from "@/lib/supabase";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error: resetErr } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/auth/callback?next=/auth/reset-password`,
      });
      if (resetErr) {
        setError(resetErr.message);
        setSubmitting(false);
        return;
      }
      setSent(true);
    } catch {
      setError("Network error while requesting password reset.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthCard
      title="Reset your password"
      subtitle="Enter your account email to receive a recovery link."
    >
      {sent ? (
        <div className="space-y-4 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-[#198E80] dark:text-[#24B6A5]" />
          <p className="text-sm text-[var(--text-secondary)]">
            If an account exists for <span className="font-semibold">{email}</span>, a reset link
            has been sent.
          </p>
          <Link
            href="/auth/login"
            className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg bg-[#123D56] px-4 py-2.5 text-sm font-semibold text-white"
          >
            Back to sign in
          </Link>
        </div>
      ) : (
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {error ? <ErrorBanner message={error} /> : null}
          <div>
            <label
              htmlFor="forgot-email"
              className="block text-sm font-medium text-[var(--text-primary)]"
            >
              Email address
            </label>
            <input
              id="forgot-email"
              type="email"
              required
              autoComplete="email"
              placeholder="Enter your email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[#123D56] focus:outline-none dark:focus:border-[#24B6A5]"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="min-h-[44px] w-full rounded-lg bg-[#123D56] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60 dark:bg-[#24B6A5] dark:text-[#06201D]"
          >
            {submitting ? "Sending link..." : "Send reset link"}
          </button>
        </form>
      )}
    </AuthCard>
  );
}
