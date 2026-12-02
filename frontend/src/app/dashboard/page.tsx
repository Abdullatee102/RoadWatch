"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Award, Bell, PlusCircle } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import {
  EmptyState,
  ErrorBanner,
  LoadingSkeleton,
  ProtectedRouteGuard,
} from "@/components/ui/StateViews";
import { ReportStatusBadge, SeverityBadge } from "@/components/ui/StatusBadge";
import { apiRequest } from "@/lib/apiClient";
import type { MyReportItem, PointsResponse } from "@/types/api";

function DashboardContent() {
  const { me, user, refreshMe, profileError } = useAuth();
  const [reports, setReports] = useState<MyReportItem[]>([]);
  const [points, setPoints] = useState<PointsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [displayName, setDisplayName] = useState(me?.profile.display_name ?? "");
  const [username, setUsername] = useState(me?.profile.username ?? "");
  const [bio, setBio] = useState(me?.profile.bio ?? "");
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);
  const [saveErr, setSaveErr] = useState<string | null>(null);

  useEffect(() => {
    if (me?.profile) {
      setDisplayName(me.profile.display_name);
      setUsername(me.profile.username ?? "");
      setBio(me.profile.bio ?? "");
    }
  }, [me]);

  const loadActivity = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [repRes, ptsRes] = await Promise.all([
        apiRequest<MyReportItem[]>("/me/reports?limit=20", { requireAuth: true }),
        apiRequest<PointsResponse>("/me/points?limit=20", { requireAuth: true }),
      ]);
      setReports(repRes.data);
      setPoints(ptsRes.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load dashboard data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadActivity();
  }, [loadActivity]);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveErr(null);
    setSaveMsg(null);
    try {
      await apiRequest("/me/profile", {
        method: "PATCH",
        requireAuth: true,
        body: {
          displayName: displayName.trim(),
          username: username.trim() || null,
          bio: bio.trim() || null,
        },
      });
      await refreshMe();
      setSaveMsg("Profile updated.");
    } catch (err) {
      setSaveErr(err instanceof Error ? err.message : "Unable to update profile.");
    } finally {
      setSaving(false);
    }
  };

  const approvedCount = reports.filter((r) => r.moderation_status === "approved").length;
  const pendingCount = reports.filter((r) => r.moderation_status === "pending_review").length;
  const rejectedOrDisputedCount = reports.filter(
    (r) => r.moderation_status === "rejected" || r.moderation_status === "disputed"
  ).length;

  const meta = user?.user_metadata as Record<string, unknown> | undefined;
  const welcomeName =
    me?.profile.display_name ||
    me?.profile.username ||
    (typeof meta?.display_name === "string" && meta.display_name.trim()) ||
    (typeof meta?.username === "string" && meta.username.trim()) ||
    (typeof meta?.full_name === "string" && meta.full_name.trim()) ||
    (typeof meta?.name === "string" && meta.name.trim()) ||
    (user?.email ? user.email.split("@")[0] : undefined) ||
    "Contributor";

  const handleRetryAll = () => {
    void Promise.all([refreshMe(), loadActivity()]);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      {profileError && (
        <div className="mb-6">
          <ErrorBanner message={profileError} onRetry={handleRetryAll} />
        </div>
      )}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">Welcome, {welcomeName}</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Track your Ogbomoso hazard submissions, contributor points, and profile settings.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/notifications"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[var(--border-strong)] px-4 py-2 text-sm font-semibold"
          >
            <Bell className="h-4 w-4" />
            <span>{me?.unreadNotifications ?? 0} unread alerts</span>
          </Link>
          <Link
            href="/report"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#123D56] px-4 py-2 text-sm font-semibold text-white dark:bg-[#24B6A5] dark:text-[#06201D]"
          >
            <PlusCircle className="h-4 w-4" />
            <span>New report</span>
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-card)] p-4">
          <p className="text-xs font-medium text-[var(--text-muted)]">Total reports</p>
          <p className="mt-1 text-2xl font-bold">{reports.length}</p>
        </div>
        <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-card)] p-4">
          <p className="text-xs font-medium text-[var(--text-muted)]">Approved</p>
          <p className="mt-1 text-2xl font-bold text-[#198E80] dark:text-[#24B6A5]">
            {approvedCount}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-card)] p-4">
          <p className="text-xs font-medium text-[var(--text-muted)]">Pending review</p>
          <p className="mt-1 text-2xl font-bold text-[#B47B12] dark:text-[#F1B84B]">
            {pendingCount}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-card)] p-4">
          <p className="text-xs font-medium text-[var(--text-muted)]">Rejected / disputed</p>
          <p className="mt-1 text-2xl font-bold text-red-700 dark:text-red-300">
            {rejectedOrDisputedCount}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-card)] p-4">
          <p className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)]">
            <Award className="h-3.5 w-3.5" /> Contributor points
          </p>
          <p className="mt-1 text-2xl font-bold">{points?.balance ?? 0}</p>
        </div>
      </div>

      {error && error !== profileError ? (
        <ErrorBanner message={error} onRetry={handleRetryAll} />
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        {/* Reporting History */}
        <section className="space-y-4">
          <h2 className="text-lg font-semibold">My Reporting History</h2>
          {loading ? (
            <LoadingSkeleton rows={3} />
          ) : reports.length === 0 ? (
            <EmptyState
              title="No reports submitted yet"
              description="Submit your first road hazard report in Ogbomoso to help keep road users informed."
              action={
                <Link
                  href="/report"
                  className="inline-flex min-h-[44px] items-center rounded-lg bg-[#123D56] px-4 py-2 text-sm font-semibold text-white"
                >
                  Report a hazard
                </Link>
              }
            />
          ) : (
            <div className="space-y-3">
              {reports.map((rep) => (
                <div
                  key={rep.id}
                  className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-card)] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <ReportStatusBadge status={rep.moderation_status} />
                      <SeverityBadge severity={rep.suggested_severity} />
                      <span className="text-xs font-medium text-[var(--text-muted)]">
                        {rep.category_name}
                      </span>
                    </div>
                    <span className="font-mono-tech text-xs text-[var(--text-muted)]">
                      {new Date(rep.submitted_at).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-[var(--text-primary)]">{rep.description}</p>
                  {rep.rejection_reason ? (
                    <p className="mt-2 rounded-lg bg-red-50 px-3 py-1.5 text-xs text-red-800 dark:bg-red-950/50 dark:text-red-200">
                      Moderator note: {rep.rejection_reason}
                    </p>
                  ) : null}
                  <div className="mt-3 flex items-center justify-between text-xs text-[var(--text-muted)]">
                    <span>{rep.evidence_count} photo(s)</span>
                    {rep.hazard_id ? (
                      <Link
                        href={`/hazards/${rep.hazard_id}`}
                        className="font-semibold text-[#198E80] hover:underline dark:text-[#24B6A5]"
                      >
                        View canonical hazard →
                      </Link>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Right Rail: Points Ledger & Profile */}
        <aside className="space-y-6">
          <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-card)] p-5">
            <h2 className="text-base font-semibold">Recent Points Activity</h2>
            {!points || points.entries.length === 0 ? (
              <p className="mt-3 text-xs text-[var(--text-secondary)]">
                No points entries recorded yet. Points are awarded by trusted server rules after
                verified contributions.
              </p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {points.entries.slice(0, 6).map((entry) => (
                  <li
                    key={entry.id}
                    className="flex items-center justify-between rounded-lg bg-[var(--bg-subtle)] px-3 py-2 text-xs"
                  >
                    <span>{entry.reason}</span>
                    <span className="font-mono-tech font-bold text-[#198E80] dark:text-[#24B6A5]">
                      +{entry.points_delta}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-card)] p-5">
            <h2 className="text-base font-semibold">Profile Settings</h2>
            <form onSubmit={(e) => void handleSaveProfile(e)} className="mt-4 space-y-3">
              <div>
                <label htmlFor="prof-name" className="block text-xs font-semibold">
                  Display name
                </label>
                <input
                  id="prof-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  placeholder="Enter your display name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm placeholder:text-[var(--text-muted)]"
                />
              </div>
              <div>
                <label htmlFor="prof-username" className="block text-xs font-semibold">
                  Username (optional)
                </label>
                <input
                  id="prof-username"
                  type="text"
                  placeholder="Choose a unique username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value.toLowerCase())}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm placeholder:text-[var(--text-muted)]"
                />
              </div>
              <div>
                <label htmlFor="prof-bio" className="block text-xs font-semibold">
                  Bio (optional)
                </label>
                <textarea
                  id="prof-bio"
                  rows={2}
                  maxLength={500}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-2.5 text-sm"
                />
              </div>
              {saveErr ? <ErrorBanner message={saveErr} /> : null}
              {saveMsg ? (
                <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
                  {saveMsg}
                </p>
              ) : null}
              <button
                type="submit"
                disabled={saving}
                className="min-h-[44px] w-full rounded-lg bg-[#123D56] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60 dark:bg-[#24B6A5] dark:text-[#06201D]"
              >
                {saving ? "Saving..." : "Save profile"}
              </button>
            </form>
          </div>
        </aside>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <ProtectedRouteGuard>
      <DashboardContent />
    </ProtectedRouteGuard>
  );
}
