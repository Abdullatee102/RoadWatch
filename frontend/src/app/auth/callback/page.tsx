"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { AuthCard } from "@/components/auth/AuthCard";
import { ErrorBanner, LoadingSkeleton } from "@/components/ui/StateViews";
import { getSupabaseBrowserClient } from "@/lib/supabase";

function CallbackHandler() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const oauthError = searchParams.get("error_description") ?? searchParams.get("error");
    if (oauthError) {
      setError(`Authentication was cancelled or failed: ${oauthError}`);
      return;
    }

    const code = searchParams.get("code");
    if (!code) {
      router.replace("/dashboard");
      return;
    }

    const supabase = getSupabaseBrowserClient();
    supabase.auth
      .exchangeCodeForSession(code)
      .then(({ error: exchangeErr }) => {
        if (exchangeErr) {
          setError(exchangeErr.message);
          return;
        }
        router.replace("/dashboard");
      })
      .catch(() => {
        setError("Failed to complete authentication callback.");
      });
  }, [router, searchParams]);

  if (error) {
    return (
      <AuthCard title="Sign-in incomplete" subtitle="We could not complete your authentication.">
        <div className="space-y-4">
          <ErrorBanner message={error} />
          <Link
            href="/auth/login"
            className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg bg-[#123D56] px-4 py-2.5 text-sm font-semibold text-white"
          >
            Return to sign in
          </Link>
        </div>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Completing sign-in" subtitle="Verifying your session...">
      <LoadingSkeleton rows={2} />
    </AuthCard>
  );
}

export default function AuthCallbackPage() {
  return (
    <Suspense
      fallback={
        <AuthCard title="Completing sign-in" subtitle="Loading...">
          <LoadingSkeleton rows={2} />
        </AuthCard>
      }
    >
      <CallbackHandler />
    </Suspense>
  );
}
