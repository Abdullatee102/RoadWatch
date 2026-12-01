"use client";

import { useCallback, useEffect, useState } from "react";
import type { UserRole } from "@roadwatch/shared";
import { useAuth } from "@/components/providers/AuthProvider";
import { ErrorBanner, LoadingSkeleton, ProtectedRouteGuard } from "@/components/ui/StateViews";
import { apiRequest } from "@/lib/apiClient";
import type { AdminUserItem, CategoryItem, PlatformConfigItem } from "@/types/api";

const ASSIGNABLE_ROLES: UserRole[] = [
  "registered_user",
  "trusted_contributor",
  "moderator",
  "administrator",
  "super_administrator",
];

function AdminContent() {
  const { me, isSuperAdmin } = useAuth();
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [configs, setConfigs] = useState<PlatformConfigItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [uRes, cRes, cfgRes] = await Promise.all([
        apiRequest<AdminUserItem[]>("/admin/users?limit=50", { requireAuth: true }),
        apiRequest<CategoryItem[]>("/categories?includeInactive=true", { requireAuth: true }),
        apiRequest<PlatformConfigItem[]>("/admin/config", { requireAuth: true }),
      ]);
      setUsers(uRes.data);
      setCategories(cRes.data);
      setConfigs(cfgRes.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load admin data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleRoleChange = async (userId: string, roleSlug: UserRole) => {
    setMsg(null);
    setError(null);
    try {
      await apiRequest(`/admin/users/${userId}/roles`, {
        method: "PATCH",
        requireAuth: true,
        body: { roleSlug },
      });
      setMsg("User role updated.");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update role.");
    }
  };

  const handleToggleCategory = async (cat: CategoryItem) => {
    setMsg(null);
    setError(null);
    try {
      await apiRequest(`/admin/categories/${cat.id}`, {
        method: "PATCH",
        requireAuth: true,
        body: { isActive: !cat.is_active },
      });
      setMsg(`Category "${cat.name}" ${cat.is_active ? "disabled" : "enabled"}.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update category.");
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6">
      <div>
        <h1 className="text-2xl font-bold text-[var(--text-primary)]">Administration</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Manage user roles, hazard categories, and review platform configuration.
        </p>
      </div>

      {error ? <ErrorBanner message={error} onRetry={() => void loadAll()} /> : null}
      {msg ? (
        <p className="rounded-lg bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200">
          {msg}
        </p>
      ) : null}

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : (
        <>
          {/* Users & Role Assignment */}
          <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-card)] p-6">
            <h2 className="text-lg font-semibold">User &amp; Role Management</h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--border-default)] text-xs text-[var(--text-muted)]">
                    <th className="py-2 pr-4">User</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2 pr-4">Current Role(s)</th>
                    <th className="py-2">Assign Role</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-default)]">
                  {users.map((u) => {
                    const isSelf = u.id === me?.profile.id;
                    const currentRole = u.roles[0] ?? "registered_user";
                    return (
                      <tr key={u.id}>
                        <td className="py-3 pr-4">
                          <p className="font-semibold">{u.display_name}</p>
                          <p className="font-mono-tech text-xs text-[var(--text-muted)]">
                            {u.id.slice(0, 8)}
                          </p>
                        </td>
                        <td className="py-3 pr-4 capitalize">{u.account_status}</td>
                        <td className="py-3 pr-4 text-xs font-medium">{u.roles.join(", ")}</td>
                        <td className="py-3">
                          <select
                            aria-label={`Role for ${u.display_name}`}
                            disabled={isSelf}
                            value={currentRole}
                            onChange={(e) =>
                              void handleRoleChange(u.id, e.target.value as UserRole)
                            }
                            className="min-h-[40px] rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 text-xs disabled:opacity-50"
                          >
                            {ASSIGNABLE_ROLES.filter(
                              (r) => r !== "super_administrator" || isSuperAdmin
                            ).map((r) => (
                              <option key={r} value={r}>
                                {r.replace("_", " ")}
                              </option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Category Management */}
          <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-card)] p-6">
            <h2 className="text-lg font-semibold">Hazard Category Management</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {categories.map((cat) => (
                <div
                  key={cat.id}
                  className="flex flex-col justify-between rounded-xl border border-[var(--border-default)] p-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold">{cat.name}</h3>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          cat.is_active
                            ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                            : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                        }`}
                      >
                        {cat.is_active ? "Active" : "Inactive"}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">{cat.description}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleToggleCategory(cat)}
                    className="mt-3 min-h-[40px] rounded-lg border border-[var(--border-strong)] px-3 text-xs font-semibold hover:bg-[var(--bg-subtle)]"
                  >
                    {cat.is_active ? "Disable category" : "Enable category"}
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* Platform Config Overview */}
          <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-card)] p-6">
            <h2 className="text-lg font-semibold">Platform Configuration Overview</h2>
            <div className="mt-4 space-y-3">
              {configs.map((cfg) => (
                <div
                  key={cfg.key}
                  className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] p-4"
                >
                  <p className="font-mono-tech text-xs font-bold text-[#123D56] dark:text-[#24B6A5]">
                    {cfg.key}
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{cfg.description}</p>
                  <pre className="mt-2 overflow-x-auto rounded-lg bg-[var(--bg-card)] p-2.5 font-mono-tech text-[11px]">
                    {JSON.stringify(cfg.value, null, 2)}
                  </pre>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}

export default function AdminPage() {
  return (
    <ProtectedRouteGuard requireAdmin>
      <AdminContent />
    </ProtectedRouteGuard>
  );
}
