"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AuthCard } from "@/components/auth/AuthCard";
import { ErrorBanner } from "@/components/ui/StateViews";
import { getSupabaseBrowserClient } from "@/lib/supabase";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error: updateErr } = await supabase.auth.updateUser({ password });
      if (updateErr) {
        setError(updateErr.message);
        setSubmitting(false);
        return;
      }
      router.push("/dashboard");
    } catch {
      setError("Unable to update password. Please try again.");
      setSubmitting(false);
    }
  };

  return (
    <AuthCard
      title="Set new password"
      subtitle="Choose a strong password for your RoadWatch account."
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        {error ? <ErrorBanner message={error} /> : null}
        <div>
          <label
            htmlFor="new-password"
            className="block text-sm font-medium text-[var(--text-primary)]"
          >
            New password
          </label>
          <input
            id="new-password"
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
          />
        </div>
        <div>
          <label
            htmlFor="confirm-password"
            className="block text-sm font-medium text-[var(--text-primary)]"
          >
            Confirm password
          </label>
          <input
            id="confirm-password"
            type="password"
            required
            minLength={8}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
          />
        </div>
        <button
          type="submit"
          disabled={submitting}
          className="min-h-[44px] w-full rounded-lg bg-[#123D56] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60 dark:bg-[#24B6A5] dark:text-[#06201D]"
        >
          {submitting ? "Updating..." : "Update password"}
        </button>
      </form>
    </AuthCard>
  );
}
