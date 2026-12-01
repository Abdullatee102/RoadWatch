"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, GitMerge, ShieldAlert, X } from "lucide-react";
import type {
  HazardLifecycleStatus,
  HazardSeverity,
  ReportModerationStatus,
} from "@roadwatch/shared";
import {
  EmptyState,
  ErrorBanner,
  LoadingSkeleton,
  ProtectedRouteGuard,
} from "@/components/ui/StateViews";
import { HazardStatusBadge, ReportStatusBadge, SeverityBadge } from "@/components/ui/StatusBadge";
import { apiRequest } from "@/lib/apiClient";
import type { ModerationReportDetailResponse, ModerationReportItem } from "@/types/api";

function ModerationContent() {
  const [statusFilter, setStatusFilter] = useState<ReportModerationStatus>("pending_review");
  const [queue, setQueue] = useState<ModerationReportItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<ModerationReportDetailResponse | null>(null);

  const [loadingQueue, setLoadingQueue] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [adjustedSeverity, setAdjustedSeverity] = useState<HazardSeverity>("moderate");
  const [reason, setReason] = useState("");
  const [targetHazardId, setTargetHazardId] = useState("");
  const [hazardStatus, setHazardStatus] = useState<HazardLifecycleStatus>("verified");
  const [actionLoading, setActionLoading] = useState(false);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [actionErr, setActionErr] = useState<string | null>(null);

  const loadQueue = useCallback(async () => {
    setLoadingQueue(true);
    setError(null);
    try {
      const { data } = await apiRequest<ModerationReportItem[]>(
        `/moderation/reports?status=${statusFilter}&limit=50`,
        { requireAuth: true }
      );
      setQueue(data);
      if (data.length > 0) {
        setSelectedId((prev) => (prev && data.some((r) => r.id === prev) ? prev : data[0].id));
      } else {
        setSelectedId(null);
        setDetail(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load moderation queue.");
    } finally {
      setLoadingQueue(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void loadQueue();
  }, [loadQueue]);

  useEffect(() => {
    if (!selectedId) return;
    setLoadingDetail(true);
    setActionErr(null);
    setActionMsg(null);
    apiRequest<ModerationReportDetailResponse>(`/moderation/reports/${selectedId}`, {
      requireAuth: true,
    })
      .then(({ data }) => {
        setDetail(data);
        setAdjustedSeverity(data.report.suggested_severity);
        setTargetHazardId(data.nearbyCandidateHazards[0]?.id ?? "");
      })
      .catch((err) => {
        setActionErr(err instanceof Error ? err.message : "Failed to load report detail.");
      })
      .finally(() => setLoadingDetail(false));
  }, [selectedId]);

  const handleApprove = async (mode: "new_hazard" | "link_existing") => {
    if (!detail) return;
    setActionErr(null);
    setActionMsg(null);
    if (reason.trim().length < 3) {
      setActionErr("Please enter a brief moderation reason (min 3 characters).");
      return;
    }
    setActionLoading(true);
    try {
      await apiRequest(`/moderation/reports/${detail.report.id}/approve`, {
        method: "POST",
        requireAuth: true,
        body: {
          mode,
          ...(mode === "link_existing" ? { targetHazardId } : {}),
          adjustedSeverity,
          reason: reason.trim(),
        },
      });
      setReason("");
      setActionMsg(`Report approved (${mode === "link_existing" ? "merged" : "new hazard"}).`);
      await loadQueue();
    } catch (err) {
      setActionErr(err instanceof Error ? err.message : "Failed to approve report.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleRejectOrDispute = async (action: "reject" | "dispute") => {
    if (!detail) return;
    setActionErr(null);
    setActionMsg(null);
    if (reason.trim().length < 5) {
      setActionErr("Please enter a reason (min 5 characters).");
      return;
    }
    setActionLoading(true);
    try {
      await apiRequest(`/moderation/reports/${detail.report.id}/${action}`, {
        method: "POST",
        requireAuth: true,
        body: { reason: reason.trim() },
      });
      setReason("");
      setActionMsg(`Report marked ${action === "reject" ? "rejected" : "disputed"}.`);
      await loadQueue();
    } catch (err) {
      setActionErr(err instanceof Error ? err.message : `Failed to ${action} report.`);
    } finally {
      setActionLoading(false);
    }
  };

  const handleUpdateHazardStatus = async () => {
    if (!detail?.report.hazard_id) return;
    setActionErr(null);
    setActionMsg(null);
    if (reason.trim().length < 5) {
      setActionErr("Enter a reason (min 5 characters) for the lifecycle update.");
      return;
    }
    setActionLoading(true);
    try {
      await apiRequest(`/moderation/hazards/${detail.report.hazard_id}/status`, {
        method: "PATCH",
        requireAuth: true,
        body: {
          lifecycleStatus: hazardStatus,
          severity: adjustedSeverity,
          reason: reason.trim(),
        },
      });
      setReason("");
      setActionMsg(`Canonical hazard updated to ${hazardStatus}.`);
    } catch (err) {
      setActionErr(err instanceof Error ? err.message : "Failed to update hazard status.");
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">Moderation Dashboard</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Review private submissions, inspect exact coordinates and evidence, and manage canonical
            hazards.
          </p>
        </div>

        <select
          aria-label="Filter queue status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as ReportModerationStatus)}
          className="min-h-[44px] rounded-lg border border-[var(--border-strong)] bg-[var(--bg-card)] px-3 text-sm font-medium"
        >
          <option value="pending_review">Pending review</option>
          <option value="disputed">Disputed</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      {error ? <ErrorBanner message={error} onRetry={() => void loadQueue()} /> : null}

      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        {/* Queue List */}
        <section className="space-y-3">
          {loadingQueue ? (
            <LoadingSkeleton rows={4} />
          ) : queue.length === 0 ? (
            <EmptyState
              title="Queue is clear"
              description={`No reports currently in "${statusFilter.replace("_", " ")}".`}
            />
          ) : (
            queue.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedId(item.id)}
                className={`w-full rounded-xl border p-4 text-left transition-colors ${
                  selectedId === item.id
                    ? "border-[#123D56] bg-[var(--bg-card)] ring-1 ring-[#123D56] dark:border-[#24B6A5] dark:ring-[#24B6A5]"
                    : "border-[var(--border-default)] bg-[var(--bg-card)] hover:border-[var(--border-strong)]"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <ReportStatusBadge status={item.moderation_status} />
                  <SeverityBadge severity={item.suggested_severity} />
                </div>
                <p className="mt-2 text-sm font-semibold text-[var(--text-primary)]">
                  {item.category_name}
                </p>
                <p className="mt-1 line-clamp-2 text-xs text-[var(--text-secondary)]">
                  {item.description}
                </p>
                <p className="mt-2 text-[11px] text-[var(--text-muted)]">
                  By {item.reporter_name} · {item.evidence_count ?? 0} photo(s)
                </p>
              </button>
            ))
          )}
        </section>

        {/* Review Pane */}
        <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-card)] p-6">
          {loadingDetail ? (
            <LoadingSkeleton rows={4} />
          ) : !detail ? (
            <EmptyState
              title="Select a report to review"
              description="Choose a report from the queue to inspect coordinates, photographs, and duplicate candidates."
            />
          ) : (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-default)] pb-4">
                <div className="flex flex-wrap items-center gap-2">
                  <ReportStatusBadge status={detail.report.moderation_status} />
                  <SeverityBadge severity={detail.report.suggested_severity} />
                  <span className="text-sm font-semibold">{detail.report.category_name}</span>
                </div>
                <span className="font-mono-tech text-xs text-[var(--text-muted)]">
                  Exact: {detail.report.exact_latitude.toFixed(6)},{" "}
                  {detail.report.exact_longitude.toFixed(6)}
                </span>
              </div>

              <div>
                <h2 className="text-sm font-semibold text-[var(--text-muted)]">
                  Reporter Description ({detail.report.reporter_name})
                </h2>
                <p className="mt-1 text-sm text-[var(--text-primary)]">
                  {detail.report.description}
                </p>
              </div>

              {/* Evidence */}
              <div>
                <h2 className="text-sm font-semibold text-[var(--text-muted)]">
                  Submitted Evidence ({detail.evidence.length})
                </h2>
                <div className="mt-2 grid gap-3 sm:grid-cols-2">
                  {detail.evidence.map((ev) => (
                    <div
                      key={ev.id}
                      className="overflow-hidden rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)]"
                    >
                      {ev.signedUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={ev.signedUrl}
                          alt={ev.caption ?? "Submitted evidence"}
                          className="aspect-[16/10] w-full object-cover"
                        />
                      ) : (
                        <div className="flex aspect-[16/10] items-center justify-center text-xs text-[var(--text-muted)]">
                          Signed URL unavailable
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Nearby Duplicate Candidates */}
              <div>
                <h2 className="text-sm font-semibold text-[var(--text-muted)]">
                  Nearby Canonical Hazards (within 150m)
                </h2>
                {detail.nearbyCandidateHazards.length === 0 ? (
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    No nearby active hazards detected.
                  </p>
                ) : (
                  <div className="mt-2 space-y-2">
                    {detail.nearbyCandidateHazards.map((cand) => (
                      <label
                        key={cand.id}
                        className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3 text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="radio"
                            name="targetHazard"
                            value={cand.id}
                            checked={targetHazardId === cand.id}
                            onChange={() => setTargetHazardId(cand.id)}
                          />
                          <div>
                            <div className="flex items-center gap-2">
                              <HazardStatusBadge status={cand.lifecycle_status} />
                              <span className="font-mono-tech text-[11px]">
                                {Math.round(cand.distance_meters)}m away
                              </span>
                            </div>
                            <p className="mt-1 text-[var(--text-primary)]">{cand.description}</p>
                          </div>
                        </div>
                      </label>
                    ))}
                  </div>
                )}
              </div>

              {/* Decision Controls */}
              <div className="space-y-4 border-t border-[var(--border-default)] pt-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="mod-sev" className="block text-xs font-semibold">
                      Final Severity
                    </label>
                    <select
                      id="mod-sev"
                      value={adjustedSeverity}
                      onChange={(e) => setAdjustedSeverity(e.target.value as HazardSeverity)}
                      className="mt-1 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm"
                    >
                      <option value="low">Low</option>
                      <option value="moderate">Moderate</option>
                      <option value="high">High</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="mod-reason" className="block text-xs font-semibold">
                      Audit Reason (required)
                    </label>
                    <input
                      id="mod-reason"
                      type="text"
                      placeholder="e.g., Clear photo evidence of pothole"
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      className="mt-1 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm"
                    />
                  </div>
                </div>

                {actionErr ? <ErrorBanner message={actionErr} /> : null}
                {actionMsg ? (
                  <p className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">
                    {actionMsg}
                  </p>
                ) : null}

                {detail.report.moderation_status === "pending_review" ||
                detail.report.moderation_status === "disputed" ? (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={() => void handleApprove("new_hazard")}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[#123D56] px-4 py-2 text-xs font-semibold text-white dark:bg-[#24B6A5] dark:text-[#06201D]"
                    >
                      <Check className="h-4 w-4" />
                      Approve as new hazard
                    </button>
                    {targetHazardId ? (
                      <button
                        type="button"
                        disabled={actionLoading}
                        onClick={() => void handleApprove("link_existing")}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#123D56] px-4 py-2 text-xs font-semibold text-[#123D56] dark:border-[#24B6A5] dark:text-[#24B6A5]"
                      >
                        <GitMerge className="h-4 w-4" />
                        Approve &amp; merge
                      </button>
                    ) : null}
                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={() => void handleRejectOrDispute("reject")}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-red-300 px-4 py-2 text-xs font-semibold text-red-700 dark:border-red-800 dark:text-red-300"
                    >
                      <X className="h-4 w-4" />
                      Reject
                    </button>
                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={() => void handleRejectOrDispute("dispute")}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] px-4 py-2 text-xs font-semibold"
                    >
                      <ShieldAlert className="h-4 w-4" />
                      Dispute
                    </button>
                  </div>
                ) : detail.report.hazard_id ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="Update canonical hazard status"
                      value={hazardStatus}
                      onChange={(e) => setHazardStatus(e.target.value as HazardLifecycleStatus)}
                      className="min-h-[44px] rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm"
                    >
                      <option value="corroborated">Corroborated</option>
                      <option value="verified">Verified</option>
                      <option value="disputed">Disputed</option>
                      <option value="resolved">Resolved</option>
                      <option value="expired">Expired</option>
                    </select>
                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={() => void handleUpdateHazardStatus()}
                      className="min-h-[44px] rounded-lg bg-[#123D56] px-4 py-2 text-xs font-semibold text-white dark:bg-[#24B6A5] dark:text-[#06201D]"
                    >
                      Update hazard lifecycle
                    </button>
                  </div>
                ) : null}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export default function ModerationPage() {
  return (
    <ProtectedRouteGuard requireModerator>
      <ModerationContent />
    </ProtectedRouteGuard>
  );
}
