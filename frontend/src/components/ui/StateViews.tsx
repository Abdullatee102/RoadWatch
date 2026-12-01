"use client";

import Link from "next/link";
import { AlertCircle, Inbox, Lock, RefreshCw } from "lucide-react";
import type { ReactNode } from "react";
import { useAuth } from "@/components/providers/AuthProvider";

export function LoadingSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading content">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-24 animate-pulse rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)]"
        />
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-card)] px-6 py-12 text-center">
      <Inbox className="h-10 w-10 text-[var(--text-muted)]" strokeWidth={1.75} aria-hidden="true" />
      <h3 className="mt-3 text-base font-semibold text-[var(--text-primary)]">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-[var(--text-secondary)]">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function ErrorBanner({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/60 dark:text-red-200"
    >
      <div className="flex items-center gap-2.5">
        <AlertCircle className="h-5 w-5 shrink-0" strokeWidth={2} aria-hidden="true" />
        <span>{message}</span>
      </div>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-50 dark:border-red-800 dark:bg-red-900/40 dark:text-red-100"
        >
          <RefreshCw className="h-3.5 w-3.5" strokeWidth={2} />
          Retry
        </button>
      ) : null}
    </div>
  );
}

export function ProtectedRouteGuard({
  children,
  requireModerator = false,
  requireAdmin = false,
}: {
  children: ReactNode;
  requireModerator?: boolean;
  requireAdmin?: boolean;
}) {
  const {
    loading,
    profileLoading,
    profileStatus,
    profileError,
    isAuthenticated,
    isModerator,
    isAdmin,
    authError,
    refreshMe,
  } = useAuth();

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10">
        <LoadingSkeleton rows={4} />
      </div>
    );
  }

  if (authError) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12">
        <ErrorBanner message={authError} />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-card)] p-8">
          <Lock className="mx-auto h-10 w-10 text-[#123D56] dark:text-[#24B6A5]" strokeWidth={2} />
          <h1 className="mt-4 text-xl font-bold text-[var(--text-primary)]">Sign in required</h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            Please sign in with your RoadWatch account to access this page.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Link
              href="/auth/login"
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#123D56] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0D2E42] dark:bg-[#24B6A5] dark:text-[#06201D]"
            >
              Sign in
            </Link>
            <Link
              href="/auth/register"
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-[var(--border-strong)] px-5 py-2.5 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              Create account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if ((requireAdmin || requireModerator) && profileLoading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10">
        <LoadingSkeleton rows={3} />
      </div>
    );
  }

  if (
    (requireAdmin || requireModerator) &&
    (profileStatus === "network_error" ||
      profileStatus === "missing_profile" ||
      profileStatus === "error")
  ) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12">
        <ErrorBanner
          message={
            profileError ??
            "Unable to verify your permissions because the RoadWatch backend is unavailable."
          }
          onRetry={() => void refreshMe()}
        />
      </div>
    );
  }

  if ((requireAdmin && !isAdmin) || (requireModerator && !isModerator)) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <div className="rounded-xl border border-red-200 bg-[var(--bg-card)] p-8 dark:border-red-900">
          <Lock className="mx-auto h-10 w-10 text-red-600 dark:text-red-400" strokeWidth={2} />
          <h1 className="mt-4 text-xl font-bold text-[var(--text-primary)]">Access restricted</h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            Your account does not have the required permissions for this area.
          </p>
          <Link
            href="/map"
            className="mt-6 inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#123D56] px-5 py-2.5 text-sm font-semibold text-white"
          >
            Return to Ogbomoso map
          </Link>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
