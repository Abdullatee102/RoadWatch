"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, ImagePlus, LocateFixed, RefreshCw, Trash2 } from "lucide-react";
import {
  EVIDENCE_ALLOWED_MIME_TYPES,
  EVIDENCE_MAX_FILE_SIZE_BYTES,
  type GeoPoint,
  type HazardSeverity,
} from "@roadwatch/shared";
import { HazardMap } from "@/components/map/HazardMap";
import { ErrorBanner, LoadingSkeleton, ProtectedRouteGuard } from "@/components/ui/StateViews";
import { apiRequest } from "@/lib/apiClient";
import { getCategoryVisual } from "@/lib/categoryAssets";
import type { CategoryItem } from "@/types/api";

interface EvidenceDraft {
  localId: string;
  file: File;
  previewUrl: string;
  status: "uploading" | "uploaded" | "error";
  storagePath?: string;
  error?: string;
}

const DEFAULT_OGBOMOSO: GeoPoint = { latitude: 8.1333, longitude: 4.2436 };

function ReportingWizard() {
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [reportId] = useState(() => crypto.randomUUID());

  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [loadingCats, setLoadingCats] = useState(true);
  const [categoryId, setCategoryId] = useState("");

  const [location, setLocation] = useState<GeoPoint>(DEFAULT_OGBOMOSO);
  const [accuracyMeters, setAccuracyMeters] = useState<number | null>(null);
  const [isManualLocation, setIsManualLocation] = useState(true);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [landmark, setLandmark] = useState("");

  const [evidence, setEvidence] = useState<EvidenceDraft[]>([]);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [description, setDescription] = useState("");
  const [severity, setSeverity] = useState<HazardSeverity>("moderate");

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedReport, setSubmittedReport] = useState<{
    id: string;
    moderation_status: string;
  } | null>(null);

  useEffect(() => {
    apiRequest<CategoryItem[]>("/categories")
      .then(({ data }) => {
        setCategories(data);
        if (data.length > 0) setCategoryId(data[0].id);
      })
      .catch(() => setCategories([]))
      .finally(() => setLoadingCats(false));
  }, []);

  const selectedCategory = useMemo(
    () => categories.find((c) => c.id === categoryId) ?? null,
    [categories, categoryId]
  );

  const captureGps = () => {
    setGpsStatus("Requesting GPS location...");
    if (!navigator.geolocation) {
      setGpsStatus("Geolocation is unsupported. Please place the pin manually on the map.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocation({
          latitude: Number(pos.coords.latitude.toFixed(6)),
          longitude: Number(pos.coords.longitude.toFixed(6)),
        });
        setAccuracyMeters(Math.round(pos.coords.accuracy));
        setIsManualLocation(false);
        setGpsStatus(
          `GPS captured (±${Math.round(pos.coords.accuracy)} m). You can still adjust the pin.`
        );
      },
      () => {
        setGpsStatus("Location permission denied. Tap or drag the map pin manually.");
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const uploadSingleFile = async (draft: EvidenceDraft) => {
    setEvidence((prev) =>
      prev.map((e) =>
        e.localId === draft.localId ? { ...e, status: "uploading", error: undefined } : e
      )
    );
    try {
      const { data: signed } = await apiRequest<{
        storagePath: string;
        signedUrl: string;
        token: string;
      }>("/reports/evidence/upload-url", {
        method: "POST",
        requireAuth: true,
        body: {
          reportId,
          mediaType: draft.file.type,
          fileSize: draft.file.size,
          fileName: draft.file.name,
        },
      });

      const uploadResp = await fetch(signed.signedUrl, {
        method: "PUT",
        headers: {
          "Content-Type": draft.file.type,
        },
        body: draft.file,
      });

      if (!uploadResp.ok) {
        throw new Error(`Upload failed (${uploadResp.status})`);
      }

      setEvidence((prev) =>
        prev.map((e) =>
          e.localId === draft.localId
            ? { ...e, status: "uploaded", storagePath: signed.storagePath }
            : e
        )
      );
    } catch (err) {
      setEvidence((prev) =>
        prev.map((e) =>
          e.localId === draft.localId
            ? {
                ...e,
                status: "error",
                error: err instanceof Error ? err.message : "Upload failed",
              }
            : e
        )
      );
    }
  };

  const handleFilesSelected = (files: FileList | null) => {
    if (!files) return;
    setUploadError(null);
    const remainingSlots = 5 - evidence.length;
    if (remainingSlots <= 0) {
      setUploadError("Maximum 5 photographs allowed per report.");
      return;
    }

    const incoming = Array.from(files).slice(0, remainingSlots);
    for (const file of incoming) {
      if (!(EVIDENCE_ALLOWED_MIME_TYPES as readonly string[]).includes(file.type)) {
        setUploadError(`Unsupported format (${file.name}). Use JPEG, PNG, or WebP.`);
        continue;
      }
      if (file.size > EVIDENCE_MAX_FILE_SIZE_BYTES) {
        setUploadError(`${file.name} exceeds the 10 MiB file size limit.`);
        continue;
      }

      const draft: EvidenceDraft = {
        localId: crypto.randomUUID(),
        file,
        previewUrl: URL.createObjectURL(file),
        status: "uploading",
      };
      setEvidence((prev) => [...prev, draft]);
      void uploadSingleFile(draft);
    }
  };

  const removeEvidence = (localId: string) => {
    setEvidence((prev) => {
      const target = prev.find((e) => e.localId === localId);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((e) => e.localId !== localId);
    });
  };

  const uploadedEvidence = evidence.filter((e) => e.status === "uploaded" && e.storagePath);
  const hasUploading = evidence.some((e) => e.status === "uploading");

  const handleSubmitReport = async () => {
    if (submitting || submittedReport) return;
    setSubmitError(null);

    const combinedDescription = landmark.trim()
      ? `[Landmark: ${landmark.trim()}] ${description.trim()}`
      : description.trim();

    if (combinedDescription.length < 10) {
      setSubmitError("Description must be at least 10 characters.");
      return;
    }
    if (uploadedEvidence.length === 0) {
      setSubmitError("Please upload at least one photograph before submitting.");
      return;
    }

    setSubmitting(true);
    try {
      const { data } = await apiRequest<{ id: string; moderation_status: string }>("/reports", {
        method: "POST",
        requireAuth: true,
        body: {
          reportId,
          categoryId,
          description: combinedDescription,
          suggestedSeverity: severity,
          observedLocation: location,
          locationAccuracyMeters: accuracyMeters,
          isManualLocation,
          evidence: uploadedEvidence.map((item) => ({
            storagePath: item.storagePath!,
            mediaType: item.file.type,
            fileSize: item.file.size,
          })),
        },
      });
      setSubmittedReport(data);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Failed to submit report.");
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedReport) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12">
        <div className="rounded-2xl border border-emerald-200 bg-[var(--bg-card)] p-8 text-center dark:border-emerald-900">
          <CheckCircle2 className="mx-auto h-12 w-12 text-[#198E80] dark:text-[#24B6A5]" />
          <h1 className="mt-4 text-2xl font-bold text-[var(--text-primary)]">
            Report submitted for review
          </h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            Your submission is currently <span className="font-semibold">Pending review</span> and
            remains private until verified by a RoadWatch moderator.
          </p>
          <p className="mt-3 font-mono-tech text-xs text-[var(--text-muted)]">
            Report ID: {submittedReport.id}
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Link
              href="/dashboard"
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#123D56] px-5 py-2.5 text-sm font-semibold text-white dark:bg-[#24B6A5] dark:text-[#06201D]"
            >
              View my reports
            </Link>
            <Link
              href="/map"
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-[var(--border-strong)] px-5 py-2.5 text-sm font-semibold"
            >
              Return to Ogbomoso map
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">Report a road hazard</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Step {step} of 5 · Reports remain private until moderator approval.
          </p>
        </div>
        <span className="rounded-full bg-[#F1B84B]/20 px-3 py-1 text-xs font-semibold text-[#B47B12] dark:text-[#F1B84B]">
          Ogbomoso Pilot
        </span>
      </div>

      {/* Stepper */}
      <ol className="mb-6 grid grid-cols-5 gap-2 text-center text-xs font-semibold">
        {["1. Category", "2. Location", "3. Photos", "4. Details", "5. Review"].map(
          (label, idx) => {
            const s = (idx + 1) as 1 | 2 | 3 | 4 | 5;
            const active = step === s;
            const done = step > s;
            return (
              <li
                key={label}
                className={`rounded-lg border px-2 py-2 ${
                  active
                    ? "border-[#123D56] bg-[#123D56] text-white dark:border-[#24B6A5] dark:bg-[#24B6A5] dark:text-[#06201D]"
                    : done
                      ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                      : "border-[var(--border-default)] bg-[var(--bg-card)] text-[var(--text-muted)]"
                }`}
              >
                {label}
              </li>
            );
          }
        )}
      </ol>

      <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-card)] p-5 sm:p-6">
        {/* Step 1: Category */}
        {step === 1 ? (
          <div className="space-y-4">
            <h2 className="text-lg font-semibold">Select hazard category</h2>
            {loadingCats ? (
              <LoadingSkeleton rows={3} />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {categories.map((cat) => {
                  const visual = getCategoryVisual(cat.slug);
                  const selected = categoryId === cat.id;
                  return (
                    <label
                      key={cat.id}
                      className={`cursor-pointer overflow-hidden rounded-xl border transition-all ${
                        selected
                          ? "border-[#123D56] ring-2 ring-[#123D56] dark:border-[#24B6A5] dark:ring-[#24B6A5]"
                          : "border-[var(--border-default)] hover:border-[var(--border-strong)]"
                      }`}
                    >
                      <input
                        type="radio"
                        name="category"
                        value={cat.id}
                        checked={selected}
                        onChange={() => setCategoryId(cat.id)}
                        className="sr-only"
                      />
                      <div className="aspect-[16/9] w-full bg-[var(--bg-subtle)]">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={visual.imagePath}
                          alt={visual.alt}
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div className="p-3.5">
                        <p className="text-sm font-semibold text-[var(--text-primary)]">
                          {cat.name}
                        </p>
                        <p className="mt-1 text-xs text-[var(--text-secondary)]">
                          {cat.description}
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        ) : null}

        {/* Step 2: Location */}
        {step === 2 ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold">Confirm hazard location</h2>
              <button
                type="button"
                onClick={captureGps}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#123D56] px-3.5 py-2 text-xs font-semibold text-[#123D56] hover:bg-[#123D56]/5 dark:border-[#24B6A5] dark:text-[#24B6A5]"
              >
                <LocateFixed className="h-4 w-4" />
                Use my current GPS location
              </button>
            </div>

            {gpsStatus ? (
              <p className="rounded-lg bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--text-secondary)]">
                {gpsStatus}
              </p>
            ) : null}

            <HazardMap
              pickerMode
              pickerLocation={location}
              onPickLocation={(pt) => {
                setLocation(pt);
                setIsManualLocation(true);
              }}
              className="h-72 w-full sm:h-80"
            />

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="landmark-input" className="block text-xs font-semibold">
                  Landmark or street (optional)
                </label>
                <input
                  id="landmark-input"
                  type="text"
                  maxLength={120}
                  placeholder="e.g., Under-G Road near LAUTECH Gate"
                  value={landmark}
                  onChange={(e) => setLandmark(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm"
                />
              </div>
              <div>
                <span className="block text-xs font-semibold">Selected coordinates</span>
                <p className="mt-1 flex min-h-[44px] items-center rounded-lg border border-[var(--border-default)] bg-[var(--bg-subtle)] px-3 font-mono-tech text-xs">
                  {location.latitude.toFixed(6)}, {location.longitude.toFixed(6)}
                </p>
              </div>
            </div>
          </div>
        ) : null}

        {/* Step 3: Photos */}
        {step === 3 ? (
          <div className="space-y-4">
            <h2 className="text-lg font-semibold">Upload photographic evidence (1–5 images)</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Accepted: JPEG, PNG, or WebP up to 10 MiB each. Uploads go to RoadWatch&apos;s private
              evidence storage.
            </p>

            {uploadError ? <ErrorBanner message={uploadError} /> : null}

            <label className="flex min-h-[120px] cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-[var(--border-strong)] bg-[var(--bg-subtle)] p-6 text-center hover:border-[#123D56] dark:hover:border-[#24B6A5]">
              <ImagePlus className="h-8 w-8 text-[var(--text-muted)]" />
              <span className="mt-2 text-sm font-semibold">Select photographs</span>
              <span className="mt-0.5 text-xs text-[var(--text-muted)]">
                {evidence.length} / 5 selected
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={(e) => handleFilesSelected(e.target.files)}
                className="sr-only"
              />
            </label>

            {evidence.length > 0 ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {evidence.map((item) => (
                  <div
                    key={item.localId}
                    className="flex items-center gap-3 rounded-xl border border-[var(--border-default)] p-2.5"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.previewUrl}
                      alt={item.file.name}
                      className="h-16 w-20 shrink-0 rounded-lg object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold">{item.file.name}</p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {(item.file.size / 1024).toFixed(0)} KB ·{" "}
                        {item.status === "uploading"
                          ? "Uploading..."
                          : item.status === "uploaded"
                            ? "Uploaded"
                            : (item.error ?? "Failed")}
                      </p>
                      {item.status === "error" ? (
                        <button
                          type="button"
                          onClick={() => void uploadSingleFile(item)}
                          className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-[#198E80]"
                        >
                          <RefreshCw className="h-3 w-3" /> Retry
                        </button>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      onClick={() => removeEvidence(item.localId)}
                      aria-label={`Remove ${item.file.name}`}
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-red-600 hover:bg-red-50 dark:text-red-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}

        {/* Step 4: Details & Severity */}
        {step === 4 ? (
          <div className="space-y-5">
            <h2 className="text-lg font-semibold">Describe the hazard and suggested severity</h2>

            <div>
              <label htmlFor="hazard-desc" className="block text-sm font-medium">
                Description (minimum 10 characters)
              </label>
              <textarea
                id="hazard-desc"
                rows={4}
                minLength={10}
                maxLength={2000}
                placeholder="Describe lane impact, depth/size, or visibility conditions..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3 text-sm"
              />
            </div>

            <div>
              <span className="block text-sm font-medium">Suggested severity</span>
              <div className="mt-2 grid gap-3 sm:grid-cols-3">
                {(
                  [
                    { value: "low", title: "Low", desc: "Minor inconvenience" },
                    {
                      value: "moderate",
                      title: "Moderate",
                      desc: "Requires caution / reduced speed",
                    },
                    { value: "high", title: "High", desc: "Significant danger or closure" },
                  ] as const
                ).map((opt) => (
                  <label
                    key={opt.value}
                    className={`cursor-pointer rounded-xl border p-3.5 ${
                      severity === opt.value
                        ? "border-[#123D56] bg-[#123D56]/5 dark:border-[#24B6A5] dark:bg-[#24B6A5]/10"
                        : "border-[var(--border-default)]"
                    }`}
                  >
                    <input
                      type="radio"
                      name="severity"
                      value={opt.value}
                      checked={severity === opt.value}
                      onChange={() => setSeverity(opt.value)}
                      className="sr-only"
                    />
                    <p className="text-sm font-semibold">{opt.title}</p>
                    <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{opt.desc}</p>
                  </label>
                ))}
              </div>
            </div>
          </div>
        ) : null}

        {/* Step 5: Review */}
        {step === 5 ? (
          <div className="space-y-4">
            <h2 className="text-lg font-semibold">Review and submit</h2>
            {submitError ? <ErrorBanner message={submitError} /> : null}

            <dl className="divide-y divide-[var(--border-default)] rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] text-sm">
              <div className="flex justify-between gap-4 p-3.5">
                <dt className="text-[var(--text-muted)]">Category</dt>
                <dd className="font-semibold">{selectedCategory?.name ?? "Selected"}</dd>
              </div>
              <div className="flex justify-between gap-4 p-3.5">
                <dt className="text-[var(--text-muted)]">Location</dt>
                <dd className="font-mono-tech text-xs">
                  {location.latitude.toFixed(6)}, {location.longitude.toFixed(6)}
                </dd>
              </div>
              <div className="flex justify-between gap-4 p-3.5">
                <dt className="text-[var(--text-muted)]">Uploaded Photos</dt>
                <dd className="font-semibold">{uploadedEvidence.length} file(s)</dd>
              </div>
              <div className="flex justify-between gap-4 p-3.5">
                <dt className="text-[var(--text-muted)]">Suggested Severity</dt>
                <dd className="font-semibold capitalize">{severity}</dd>
              </div>
              <div className="p-3.5">
                <dt className="text-[var(--text-muted)]">Description</dt>
                <dd className="mt-1 text-xs text-[var(--text-primary)]">
                  {landmark.trim() ? `[Landmark: ${landmark.trim()}] ` : ""}
                  {description}
                </dd>
              </div>
            </dl>

            <p className="flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Moderators review every report before publication. You will receive an in-app
                notification once reviewed.
              </span>
            </p>
          </div>
        ) : null}

        {/* Wizard Controls */}
        <div className="mt-6 flex items-center justify-between gap-3 border-t border-[var(--border-default)] pt-4">
          <button
            type="button"
            disabled={step === 1 || submitting}
            onClick={() => setStep((s) => Math.max(1, s - 1) as 1 | 2 | 3 | 4 | 5)}
            className="min-h-[44px] rounded-lg border border-[var(--border-strong)] px-4 py-2 text-sm font-semibold disabled:opacity-40"
          >
            Back
          </button>

          {step < 5 ? (
            <button
              type="button"
              disabled={
                (step === 1 && !categoryId) ||
                (step === 3 && (uploadedEvidence.length === 0 || hasUploading)) ||
                (step === 4 && description.trim().length < 10)
              }
              onClick={() => setStep((s) => Math.min(5, s + 1) as 1 | 2 | 3 | 4 | 5)}
              className="min-h-[44px] rounded-lg bg-[#123D56] px-5 py-2 text-sm font-semibold text-white disabled:opacity-40 dark:bg-[#24B6A5] dark:text-[#06201D]"
            >
              Continue
            </button>
          ) : (
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleSubmitReport()}
              className="min-h-[44px] rounded-lg bg-[#123D56] px-5 py-2 text-sm font-semibold text-white disabled:opacity-50 dark:bg-[#24B6A5] dark:text-[#06201D]"
            >
              {submitting ? "Submitting report..." : "Submit report for review"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ReportPage() {
  return (
    <ProtectedRouteGuard>
      <ReportingWizard />
    </ProtectedRouteGuard>
  );
}
