"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, CheckCircle2, Clock, Flag, MapPin, ShieldAlert } from "lucide-react";
import type { ConfirmationType } from "@roadwatch/shared";
import { HazardMap } from "@/components/map/HazardMap";
import { useAuth } from "@/components/providers/AuthProvider";
import { ErrorBanner, LoadingSkeleton } from "@/components/ui/StateViews";
import { HazardStatusBadge, SeverityBadge } from "@/components/ui/StatusBadge";
import { apiRequest } from "@/lib/apiClient";
import { getCategoryVisual } from "@/lib/categoryAssets";
import type { ConfirmationsSummaryResponse, HazardDetailResponse } from "@/types/api";

export default function HazardDetailPage() {
  const params = useParams<{ id: string }>();
  const hazardId = params.id;
  const { isAuthenticated } = useAuth();

  const [detail, setDetail] = useState<HazardDetailResponse | null>(null);
  const [confirmations, setConfirmations] = useState<ConfirmationsSummaryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [confirmType, setConfirmType] = useState<ConfirmationType>("confirm_exists");
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [detailRes, confRes] = await Promise.all([
        apiRequest<HazardDetailResponse>(`/hazards/${hazardId}`),
        apiRequest<ConfirmationsSummaryResponse>(`/hazards/${hazardId}/confirmations`),
      ]);
      setDetail(detailRes.data);
      setConfirmations(confRes.data);
      if (confRes.data.myConfirmation) {
        setConfirmType(confRes.data.myConfirmation.confirmation_type);
        setComment(confRes.data.myConfirmation.comment ?? "");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load hazard details.");
    } finally {
      setLoading(false);
    }
  }, [hazardId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleConfirm = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setSubmitError(null);
    setFeedbackMsg(null);
    try {
      await apiRequest(`/hazards/${hazardId}/confirmations`, {
        method: "POST",
        requireAuth: true,
        body: {
          confirmationType: confirmType,
          ...(comment.trim() ? { comment: comment.trim() } : {}),
        },
      });
      setFeedbackMsg("Your community feedback has been recorded.");
      await loadData();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Failed to submit feedback.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <LoadingSkeleton rows={4} />
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <Link
          href="/map"
          className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[#198E80]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Ogbomoso map
        </Link>
        <ErrorBanner message={error ?? "Hazard not found."} onRetry={() => void loadData()} />
      </div>
    );
  }

  const { hazard, evidence, statusHistory } = detail;
  const categoryVisual = getCategoryVisual(hazard.category_slug);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/map"
          className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-[#198E80] hover:underline dark:text-[#24B6A5]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Ogbomoso map
        </Link>
        <span className="font-mono-tech text-xs text-[var(--text-muted)]">
          Physical Hazard · {hazard.id.slice(0, 8)}
        </span>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        {/* Left Main Content */}
        <div className="space-y-6">
          <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-card)] p-6">
            <div className="flex flex-wrap items-center gap-2">
              <HazardStatusBadge status={hazard.lifecycle_status} />
              <SeverityBadge severity={hazard.severity} />
              <span className="rounded-full bg-[var(--bg-subtle)] px-3 py-0.5 text-xs font-medium text-[var(--text-secondary)]">
                {hazard.category_name}
              </span>
            </div>

            <h1 className="mt-4 text-2xl font-bold text-[var(--text-primary)]">
              {hazard.title || hazard.category_name}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
              {hazard.description}
            </p>

            {hazard.lifecycle_status === "disputed" ? (
              <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-100">
                This hazard is currently disputed and requires further moderator review. It has not
                been confirmed as resolved.
              </div>
            ) : null}

            <div className="mt-4 flex flex-wrap gap-4 border-t border-[var(--border-default)] pt-4 text-xs text-[var(--text-muted)]">
              <span className="flex items-center gap-1.5 font-mono-tech">
                <MapPin className="h-3.5 w-3.5" />
                Approx: {hazard.latitude.toFixed(4)}, {hazard.longitude.toFixed(4)}
              </span>
              <span className="flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5" />
                First reported: {new Date(hazard.first_reported_at).toLocaleDateString()}
              </span>
              {hazard.last_confirmed_at ? (
                <span>
                  Last confirmed: {new Date(hazard.last_confirmed_at).toLocaleDateString()}
                </span>
              ) : null}
            </div>
          </section>

          {/* Evidence Gallery */}
          <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-card)] p-6">
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">
              Approved Photographic Evidence
            </h2>
            {evidence.length === 0 ? (
              <div className="mt-4 flex items-center gap-4 rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] p-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={categoryVisual.imagePath}
                  alt={categoryVisual.alt}
                  className="h-20 w-28 rounded-lg object-cover"
                />
                <p className="text-xs text-[var(--text-secondary)]">
                  Illustrative category reference shown. User-submitted photographs appear here once
                  signed URLs are available for approved reports.
                </p>
              </div>
            ) : (
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {evidence.map((item) => (
                  <figure
                    key={item.id}
                    className="overflow-hidden rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)]"
                  >
                    {item.signedUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.signedUrl}
                        alt={item.caption ?? "Approved road hazard evidence"}
                        className="aspect-[16/10] w-full object-cover"
                      />
                    ) : (
                      <div className="flex aspect-[16/10] items-center justify-center text-xs text-[var(--text-muted)]">
                        Evidence preview unavailable
                      </div>
                    )}
                    {item.caption ? (
                      <figcaption className="p-2.5 text-xs text-[var(--text-secondary)]">
                        {item.caption}
                      </figcaption>
                    ) : null}
                  </figure>
                ))}
              </div>
            )}
          </section>

          {/* Lifecycle Timeline */}
          <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-card)] p-6">
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">
              Hazard Lifecycle History
            </h2>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Community confirmations support corroboration; human moderators verify or resolve
              physical hazards.
            </p>
            {statusHistory.length === 0 ? (
              <p className="mt-4 text-sm text-[var(--text-secondary)]">
                No status changes recorded yet.
              </p>
            ) : (
              <ul className="mt-4 space-y-3">
                {statusHistory.map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3 text-xs"
                  >
                    <div>
                      <span className="font-semibold capitalize text-[var(--text-primary)]">
                        {item.new_status.replace("_", " ")}
                      </span>
                      <p className="mt-0.5 text-[var(--text-secondary)]">{item.reason}</p>
                    </div>
                    <span className="font-mono-tech text-[var(--text-muted)]">
                      {new Date(item.created_at).toLocaleDateString()}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Right Rail: Community Verification + Approximate Area Map */}
        <aside className="space-y-6">
          <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-card)] p-5">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Community Verification
            </h2>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div className="rounded-lg bg-[var(--bg-subtle)] p-3">
                <p className="text-xs text-[var(--text-muted)]">Confirmations</p>
                <p className="mt-1 text-xl font-bold text-[#198E80] dark:text-[#24B6A5]">
                  {hazard.confirmation_count}
                </p>
              </div>
              <div className="rounded-lg bg-[var(--bg-subtle)] p-3">
                <p className="text-xs text-[var(--text-muted)]">Disputes</p>
                <p className="mt-1 text-xl font-bold text-[var(--text-primary)]">
                  {hazard.dispute_count}
                </p>
              </div>
            </div>

            {isAuthenticated ? (
              <form onSubmit={(e) => void handleConfirm(e)} className="mt-4 space-y-3">
                <label className="block text-xs font-semibold text-[var(--text-primary)]">
                  Your current observation
                </label>
                <div className="space-y-2">
                  {[
                    {
                      value: "confirm_exists" as const,
                      label: "Confirm hazard is still present",
                      Icon: CheckCircle2,
                    },
                    {
                      value: "dispute_inaccurate" as const,
                      label: "Dispute inaccurate info",
                      Icon: ShieldAlert,
                    },
                    {
                      value: "report_resolved" as const,
                      label: "Report as repaired / resolved",
                      Icon: Flag,
                    },
                  ].map(({ value, label, Icon }) => (
                    <label
                      key={value}
                      className={`flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 text-xs font-medium ${
                        confirmType === value
                          ? "border-[#123D56] bg-[#123D56]/5 dark:border-[#24B6A5] dark:bg-[#24B6A5]/10"
                          : "border-[var(--border-default)]"
                      }`}
                    >
                      <input
                        type="radio"
                        name="confirmType"
                        value={value}
                        checked={confirmType === value}
                        onChange={() => setConfirmType(value)}
                        className="accent-[#123D56]"
                      />
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>

                <textarea
                  rows={2}
                  maxLength={500}
                  placeholder="Optional observation note..."
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-2.5 text-xs"
                />

                {submitError ? <ErrorBanner message={submitError} /> : null}
                {feedbackMsg ? (
                  <p className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200">
                    {feedbackMsg}
                  </p>
                ) : null}

                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[44px] w-full rounded-lg bg-[#123D56] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0D2E42] disabled:opacity-60 dark:bg-[#24B6A5] dark:text-[#06201D]"
                >
                  {submitting
                    ? "Submitting..."
                    : confirmations?.myConfirmation
                      ? "Update my feedback"
                      : "Submit feedback"}
                </button>
              </form>
            ) : (
              <div className="mt-4 rounded-lg border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3 text-xs text-[var(--text-secondary)]">
                <Link
                  href="/auth/login"
                  className="font-semibold text-[#198E80] hover:underline dark:text-[#24B6A5]"
                >
                  Sign in
                </Link>{" "}
                to confirm or dispute this hazard.
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-card)] p-5">
            <h2 className="mb-3 text-base font-semibold text-[var(--text-primary)]">
              Approximate Public Area
            </h2>
            <HazardMap hazards={[hazard]} selectedHazardId={hazard.id} className="h-56 w-full" />
          </div>
        </aside>
      </div>
    </div>
  );
}
