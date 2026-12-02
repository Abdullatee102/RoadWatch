"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AuthCard, PasswordInput } from "@/components/auth/AuthCard";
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
          <PasswordInput
            id="new-password"
            required
            minLength={8}
            autoComplete="new-password"
            placeholder="Create a new password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <div>
          <label
            htmlFor="confirm-password"
            className="block text-sm font-medium text-[var(--text-primary)]"
          >
            Confirm password
          </label>
          <PasswordInput
            id="confirm-password"
            required
            minLength={8}
            autoComplete="new-password"
            placeholder="Re-enter your password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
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
