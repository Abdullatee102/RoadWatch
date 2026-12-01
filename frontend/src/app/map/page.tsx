"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { List, Map as MapIcon, MapPin, PlusCircle, Search } from "lucide-react";
import type { HazardSeverity, PaginationMeta } from "@roadwatch/shared";
import { HazardMap } from "@/components/map/HazardMap";
import { EmptyState, ErrorBanner, LoadingSkeleton } from "@/components/ui/StateViews";
import { HazardStatusBadge, SeverityBadge } from "@/components/ui/StatusBadge";
import { apiRequest } from "@/lib/apiClient";
import type { CategoryItem, HazardItem } from "@/types/api";

export default function HazardMapPage() {
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [hazards, setHazards] = useState<HazardItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [selectedHazard, setSelectedHazard] = useState<HazardItem | null>(null);

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [severity, setSeverity] = useState<"" | HazardSeverity>("");
  const [status, setStatus] = useState("");
  const [bbox, setBbox] = useState("");
  const [page, setPage] = useState(1);
  const [viewMode, setViewMode] = useState<"map" | "list">("map");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<CategoryItem[]>("/categories")
      .then(({ data }) => setCategories(data))
      .catch(() => setCategories([]));
  }, []);

  const loadHazards = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        params.set("page", String(page));
        params.set("limit", "25");
        if (search.trim()) params.set("q", search.trim());
        if (category) params.set("category", category);
        if (severity) params.set("severity", severity);
        if (status) params.set("status", status);
        if (bbox) params.set("bbox", bbox);

        const res = await apiRequest<HazardItem[], PaginationMeta>(
          `/hazards?${params.toString()}`,
          {
            signal,
          }
        );
        setHazards(res.data);
        setMeta(res.meta ?? null);
        if (res.data.length > 0 && !selectedHazard) {
          setSelectedHazard(res.data[0]);
        }
      } catch (err) {
        if (err instanceof Error && err.message.includes("cancelled")) return;
        setError(err instanceof Error ? err.message : "Failed to load Ogbomoso hazards.");
      } finally {
        setLoading(false);
      }
    },
    [page, search, category, severity, status, bbox, selectedHazard]
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadHazards(controller.signal);
    return () => controller.abort();
  }, [loadHazards]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">
            Ogbomoso Hazard Discovery Map
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Showing moderator-approved active hazards with privacy-safe approximate locations.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-[var(--border-default)] bg-[var(--bg-subtle)] p-0.5 lg:hidden">
            <button
              type="button"
              onClick={() => setViewMode("map")}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-md px-3 text-xs font-semibold ${
                viewMode === "map" ? "bg-[var(--bg-card)] text-[#123D56] dark:text-[#24B6A5]" : ""
              }`}
            >
              <MapIcon className="h-4 w-4" />
              Map
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-md px-3 text-xs font-semibold ${
                viewMode === "list" ? "bg-[var(--bg-card)] text-[#123D56] dark:text-[#24B6A5]" : ""
              }`}
            >
              <List className="h-4 w-4" />
              List
            </button>
          </div>
          <Link
            href="/report"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[#123D56] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0D2E42] dark:bg-[#24B6A5] dark:text-[#06201D]"
          >
            <PlusCircle className="h-4 w-4" />
            <span>Report hazard</span>
          </Link>
        </div>
      </div>

      {/* Filters */}
      <div className="mb-4 grid gap-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-card)] p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search className="pointer-events-none absolute top-3.5 left-3 h-4 w-4 text-[var(--text-muted)]" />
          <input
            type="search"
            placeholder="Search description or corridor..."
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            aria-label="Search hazards"
            className="min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] pr-3 pl-9 text-sm"
          />
        </div>

        <select
          aria-label="Filter by category"
          value={category}
          onChange={(e) => {
            setPage(1);
            setCategory(e.target.value);
          }}
          className="min-h-[44px] rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm"
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by severity"
          value={severity}
          onChange={(e) => {
            setPage(1);
            setSeverity(e.target.value as "" | HazardSeverity);
          }}
          className="min-h-[44px] rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm"
        >
          <option value="">All severities</option>
          <option value="low">Low severity</option>
          <option value="moderate">Moderate severity</option>
          <option value="high">High severity</option>
        </select>

        <select
          aria-label="Filter by status"
          value={status}
          onChange={(e) => {
            setPage(1);
            setStatus(e.target.value);
          }}
          className="min-h-[44px] rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm"
        >
          <option value="">All active statuses</option>
          <option value="unconfirmed">Unconfirmed</option>
          <option value="corroborated">Corroborated</option>
          <option value="verified">Verified</option>
          <option value="disputed">Disputed</option>
        </select>
      </div>

      {error ? <ErrorBanner message={error} onRetry={() => void loadHazards()} /> : null}

      <div className="mt-4 grid gap-4 lg:grid-cols-[380px_1fr]">
        {/* Hazard List Rail */}
        <section
          aria-label="Approved hazards list"
          className={`${viewMode === "list" ? "block" : "hidden"} space-y-3 lg:block`}
        >
          {loading ? (
            <LoadingSkeleton rows={4} />
          ) : hazards.length === 0 ? (
            <EmptyState
              title="No approved hazards match your filters"
              description="Roads without reports are not guaranteed to be hazard-free. Try widening your filters or pan the Ogbomoso map."
            />
          ) : (
            <div className="space-y-3">
              {hazards.map((hazard) => {
                const selected = selectedHazard?.id === hazard.id;
                return (
                  <div
                    key={hazard.id}
                    onClick={() => setSelectedHazard(hazard)}
                    className={`cursor-pointer rounded-xl border p-4 transition-colors ${
                      selected
                        ? "border-[#123D56] bg-[var(--bg-card)] ring-1 ring-[#123D56] dark:border-[#24B6A5] dark:ring-[#24B6A5]"
                        : "border-[var(--border-default)] bg-[var(--bg-card)] hover:border-[var(--border-strong)]"
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <HazardStatusBadge status={hazard.lifecycle_status} />
                      <SeverityBadge severity={hazard.severity} />
                    </div>
                    <h2 className="mt-2.5 text-sm font-semibold text-[var(--text-primary)]">
                      {hazard.title || hazard.category_name}
                    </h2>
                    <p className="mt-1 line-clamp-2 text-xs text-[var(--text-secondary)]">
                      {hazard.description}
                    </p>
                    <div className="mt-3 flex items-center justify-between text-xs text-[var(--text-muted)]">
                      <span className="font-mono-tech">
                        {hazard.latitude.toFixed(4)}, {hazard.longitude.toFixed(4)}
                      </span>
                      <Link
                        href={`/hazards/${hazard.id}`}
                        className="font-semibold text-[#198E80] hover:underline dark:text-[#24B6A5]"
                      >
                        View details →
                      </Link>
                    </div>
                  </div>
                );
              })}

              {meta && meta.totalPages > 1 ? (
                <div className="flex items-center justify-between pt-2 text-xs">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="min-h-[40px] rounded-lg border border-[var(--border-default)] px-3 font-medium disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <span className="text-[var(--text-secondary)]">
                    Page {meta.page} of {meta.totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={page >= meta.totalPages}
                    onClick={() => setPage((p) => p + 1)}
                    className="min-h-[40px] rounded-lg border border-[var(--border-default)] px-3 font-medium disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              ) : null}
            </div>
          )}
        </section>

        {/* Map Canvas + Selected Card */}
        <section className={`${viewMode === "map" ? "block" : "hidden"} space-y-3 lg:block`}>
          <HazardMap
            hazards={hazards}
            selectedHazardId={selectedHazard?.id}
            onSelectHazard={(h) => setSelectedHazard(h)}
            onBoundsChange={(nextBbox) => setBbox(nextBbox)}
            className="h-[460px] w-full lg:h-[600px]"
          />

          {selectedHazard ? (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--border-default)] bg-[var(--bg-card)] p-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <HazardStatusBadge status={selectedHazard.lifecycle_status} />
                  <SeverityBadge severity={selectedHazard.severity} />
                  <span className="text-xs font-medium text-[var(--text-muted)]">
                    {selectedHazard.category_name}
                  </span>
                </div>
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  {selectedHazard.title || selectedHazard.description}
                </p>
                <p className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                  <MapPin className="h-3.5 w-3.5" />
                  <span className="font-mono-tech">
                    Approx: {selectedHazard.latitude.toFixed(4)},{" "}
                    {selectedHazard.longitude.toFixed(4)}
                  </span>
                  <span>· {selectedHazard.confirmation_count} confirmations</span>
                </p>
              </div>
              <Link
                href={`/hazards/${selectedHazard.id}`}
                className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#123D56] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0D2E42] dark:bg-[#24B6A5] dark:text-[#06201D]"
              >
                View full details
              </Link>
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}
