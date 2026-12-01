"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import {
  EmptyState,
  ErrorBanner,
  LoadingSkeleton,
  ProtectedRouteGuard,
} from "@/components/ui/StateViews";
import { apiRequest } from "@/lib/apiClient";
import type { NotificationsResponse } from "@/types/api";

function NotificationsContent() {
  const { refreshMe } = useAuth();
  const [data, setData] = useState<NotificationsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<NotificationsResponse>("/notifications?limit=50", {
        requireAuth: true,
      });
      setData(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load notifications.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  const markRead = async (id: string) => {
    await apiRequest(`/notifications/${id}/read`, { method: "PATCH", requireAuth: true });
    await Promise.all([loadNotifications(), refreshMe()]);
  };

  const markAllRead = async () => {
    await apiRequest("/notifications/read-all", { method: "POST", requireAuth: true });
    await Promise.all([loadNotifications(), refreshMe()]);
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">Notifications Centre</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Updates on your submitted reports and hazard lifecycle changes.
          </p>
        </div>
        <button
          type="button"
          disabled={!data || data.unreadCount === 0}
          onClick={() => void markAllRead()}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[var(--border-strong)] px-4 py-2 text-sm font-semibold disabled:opacity-40"
        >
          <CheckCheck className="h-4 w-4" />
          Mark all as read
        </button>
      </div>

      {error ? <ErrorBanner message={error} onRetry={() => void loadNotifications()} /> : null}

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          title="No notifications yet"
          description="You will see updates here when moderators review your reports or hazards change status."
        />
      ) : (
        <div className="space-y-3">
          {data.items.map((item) => (
            <div
              key={item.id}
              className={`rounded-xl border p-4 ${
                item.read_at
                  ? "border-[var(--border-default)] bg-[var(--bg-card)]"
                  : "border-[#24B6A5]/50 bg-[#24B6A5]/5 dark:bg-[#24B6A5]/10"
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <Bell className="mt-0.5 h-4 w-4 shrink-0 text-[#198E80] dark:text-[#24B6A5]" />
                  <div>
                    <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                      {item.title}
                    </h2>
                    <p className="mt-1 text-sm text-[var(--text-secondary)]">{item.body}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
                      <span className="font-mono-tech text-[var(--text-muted)]">
                        {new Date(item.created_at).toLocaleString()}
                      </span>
                      {item.related_entity_type === "hazard" && item.related_entity_id ? (
                        <Link
                          href={`/hazards/${item.related_entity_id}`}
                          className="font-semibold text-[#198E80] hover:underline dark:text-[#24B6A5]"
                        >
                          View hazard →
                        </Link>
                      ) : null}
                    </div>
                  </div>
                </div>
                {!item.read_at ? (
                  <button
                    type="button"
                    onClick={() => void markRead(item.id)}
                    className="min-h-[40px] rounded-lg border border-[var(--border-default)] px-3 text-xs font-semibold hover:bg-[var(--bg-subtle)]"
                  >
                    Mark read
                  </button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function NotificationsPage() {
  return (
    <ProtectedRouteGuard>
      <NotificationsContent />
    </ProtectedRouteGuard>
  );
}
