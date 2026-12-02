"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  ChevronDown,
  LayoutDashboard,
  LogIn,
  LogOut,
  Map,
  Menu,
  PlusCircle,
  Shield,
  SlidersHorizontal,
  UserPlus,
  X,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { APP_TAGLINE, INITIAL_PILOT_AREA } from "@roadwatch/shared";
import { useAuth } from "@/components/providers/AuthProvider";
import { ThemeToggle } from "@/components/ui/ThemeToggle";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "RW";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatPrimaryRole(roles: string[] | undefined): string {
  if (!roles || roles.length === 0) return "Registered User";
  if (roles.includes("super_administrator")) return "Super Administrator";
  if (roles.includes("administrator")) return "Administrator";
  if (roles.includes("moderator")) return "Moderator";
  if (roles.includes("trusted_contributor")) return "Trusted Contributor";
  return "Registered User";
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { isAuthenticated, isModerator, isAdmin, me, user, signOut } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);

  const userMeta = user?.user_metadata as Record<string, unknown> | undefined;
  const accountLabel =
    me?.profile.display_name ||
    me?.profile.username ||
    (typeof userMeta?.display_name === "string" && userMeta.display_name.trim()) ||
    (typeof userMeta?.username === "string" && userMeta.username.trim()) ||
    (typeof userMeta?.full_name === "string" && userMeta.full_name.trim()) ||
    (typeof userMeta?.name === "string" && userMeta.name.trim()) ||
    (user?.email ? user.email.split("@")[0] : undefined) ||
    "Account";
  const accountInitials = getInitials(accountLabel);
  const primaryRoleLabel = formatPrimaryRole(me?.roles);

  useEffect(() => {
    setMobileMenuOpen(false);
    setAccountMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!accountMenuOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(event.target as Node)) {
        setAccountMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setAccountMenuOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [accountMenuOpen]);

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    setAccountMenuOpen(false);
    setMobileMenuOpen(false);
    try {
      await signOut();
    } finally {
      setSigningOut(false);
    }
  };

  const navItems = [
    { href: "/map", label: "Explore Map", Icon: Map, visible: true },
    { href: "/report", label: "Report Hazard", Icon: PlusCircle, visible: true },
    { href: "/dashboard", label: "Dashboard", Icon: LayoutDashboard, visible: isAuthenticated },
    {
      href: "/notifications",
      label: "Alerts",
      Icon: Bell,
      visible: isAuthenticated,
      badge: me?.unreadNotifications ?? 0,
    },
    { href: "/moderation", label: "Moderation", Icon: Shield, visible: isModerator },
    { href: "/admin", label: "Admin", Icon: SlidersHorizontal, visible: isAdmin },
  ].filter((item) => item.visible);

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <header className="sticky top-0 z-40 border-b border-[var(--border-default)] bg-[var(--bg-card)]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link href="/" className="flex items-center gap-2" aria-label="RoadWatch Home">
              {/* Light & Dark horizontal logos */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/branding/logo-horizontal-light.svg"
                alt="RoadWatch"
                className="hidden h-9 w-auto sm:block dark:sm:hidden"
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/branding/logo-horizontal-dark.svg"
                alt="RoadWatch"
                className="hidden h-9 w-auto dark:sm:block"
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/branding/logo-icon.svg" alt="RoadWatch" className="h-9 w-9 sm:hidden" />
            </Link>
            <span className="hidden rounded-full border border-[#24B6A5]/30 bg-[#24B6A5]/10 px-2.5 py-0.5 text-xs font-semibold text-[#198E80] md:inline-block dark:text-[#24B6A5]">
              Ogbomoso Pilot
            </span>
          </div>

          <nav aria-label="Primary navigation" className="hidden items-center gap-1 lg:flex">
            {navItems.map(({ href, label, Icon, badge }) => {
              const active = pathname === href || pathname.startsWith(`${href}/`);
              return (
                <Link
                  key={href}
                  href={href}
                  className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    active
                      ? "bg-[#123D56] text-white dark:bg-[#24B6A5] dark:text-[#06201D]"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Icon className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                  <span>{label}</span>
                  {badge && badge > 0 ? (
                    <span className="ml-0.5 rounded-full bg-[#F1B84B] px-1.5 py-0.5 text-[11px] font-bold text-[#271900]">
                      {badge}
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            {isAuthenticated ? (
              <div ref={accountMenuRef} className="relative hidden sm:block">
                <button
                  type="button"
                  onClick={() => setAccountMenuOpen((prev) => !prev)}
                  aria-haspopup="menu"
                  aria-expanded={accountMenuOpen}
                  aria-label="Account menu"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[var(--border-default)] px-2.5 py-1.5 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                >
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#123D56] text-xs font-bold text-white dark:bg-[#24B6A5] dark:text-[#06201D]">
                    {accountInitials}
                  </span>
                  <span className="max-w-[140px] truncate">{accountLabel}</span>
                  <ChevronDown className="h-4 w-4 text-[var(--text-muted)]" />
                </button>

                {accountMenuOpen ? (
                  <div
                    role="menu"
                    aria-label="Account actions"
                    className="absolute right-0 mt-2 w-60 rounded-xl border border-[var(--border-default)] bg-[var(--bg-card)] p-1.5 shadow-lg"
                  >
                    <div className="border-b border-[var(--border-default)] px-3 py-2">
                      <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                        {accountLabel}
                      </p>
                      <p className="text-xs text-[var(--text-muted)]">{primaryRoleLabel}</p>
                    </div>
                    <Link
                      role="menuitem"
                      href="/dashboard"
                      onClick={() => setAccountMenuOpen(false)}
                      className="mt-1 flex min-h-[40px] items-center gap-2 rounded-lg px-3 py-2 text-sm text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                    >
                      <LayoutDashboard className="h-4 w-4" />
                      Dashboard
                    </Link>
                    <Link
                      role="menuitem"
                      href="/notifications"
                      onClick={() => setAccountMenuOpen(false)}
                      className="flex min-h-[40px] items-center justify-between rounded-lg px-3 py-2 text-sm text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                    >
                      <span className="flex items-center gap-2">
                        <Bell className="h-4 w-4" />
                        Notifications
                      </span>
                      {(me?.unreadNotifications ?? 0) > 0 ? (
                        <span className="rounded-full bg-[#F1B84B] px-2 py-0.5 text-xs font-bold text-[#271900]">
                          {me?.unreadNotifications}
                        </span>
                      ) : null}
                    </Link>
                    {isModerator ? (
                      <Link
                        role="menuitem"
                        href="/moderation"
                        onClick={() => setAccountMenuOpen(false)}
                        className="flex min-h-[40px] items-center gap-2 rounded-lg px-3 py-2 text-sm text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                      >
                        <Shield className="h-4 w-4" />
                        Moderation
                      </Link>
                    ) : null}
                    {isAdmin ? (
                      <Link
                        role="menuitem"
                        href="/admin"
                        onClick={() => setAccountMenuOpen(false)}
                        className="flex min-h-[40px] items-center gap-2 rounded-lg px-3 py-2 text-sm text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                      >
                        <SlidersHorizontal className="h-4 w-4" />
                        Admin
                      </Link>
                    ) : null}
                    <button
                      role="menuitem"
                      type="button"
                      disabled={signingOut}
                      onClick={() => void handleSignOut()}
                      className="mt-1 flex min-h-[40px] w-full items-center gap-2 rounded-lg border-t border-[var(--border-default)] px-3 py-2 text-left text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-60 dark:text-red-300 dark:hover:bg-red-950/40"
                    >
                      <LogOut className="h-4 w-4" />
                      {signingOut ? "Signing out..." : "Sign out"}
                    </button>
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="hidden items-center gap-2 sm:flex">
                <Link
                  href="/auth/login"
                  className="inline-flex min-h-[44px] items-center rounded-lg border border-[var(--border-strong)] px-3.5 py-2 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                >
                  Sign in
                </Link>
                <Link
                  href="/auth/register"
                  className="inline-flex min-h-[44px] items-center rounded-lg bg-[#123D56] px-3.5 py-2 text-sm font-semibold text-white hover:bg-[#0D2E42] dark:bg-[#24B6A5] dark:text-[#06201D]"
                >
                  Create account
                </Link>
              </div>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-label="Toggle navigation menu"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-[var(--border-default)] lg:hidden"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen ? (
          <div className="border-t border-[var(--border-default)] bg-[var(--bg-card)] px-4 py-3 lg:hidden">
            <div className="flex flex-col gap-1">
              {navItems.map(({ href, label, Icon, badge }) => (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex min-h-[44px] items-center justify-between rounded-lg px-3 py-2 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                >
                  <span className="flex items-center gap-2">
                    <Icon className="h-4 w-4" strokeWidth={2} />
                    {label}
                  </span>
                  {badge && badge > 0 ? (
                    <span className="rounded-full bg-[#F1B84B] px-2 py-0.5 text-xs font-bold text-[#271900]">
                      {badge}
                    </span>
                  ) : null}
                </Link>
              ))}
              {isAuthenticated ? (
                <div className="mt-2 border-t border-[var(--border-default)] pt-2">
                  <div className="flex items-center gap-2.5 px-3 py-1.5">
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#123D56] text-xs font-bold text-white dark:bg-[#24B6A5] dark:text-[#06201D]">
                      {accountInitials}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                        {accountLabel}
                      </p>
                      <p className="text-xs text-[var(--text-muted)]">{primaryRoleLabel}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={signingOut}
                    onClick={() => void handleSignOut()}
                    className="flex min-h-[44px] w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-60 dark:text-red-300 dark:hover:bg-red-950/40"
                  >
                    <LogOut className="h-4 w-4" strokeWidth={2} />
                    {signingOut ? "Signing out..." : "Sign out"}
                  </button>
                </div>
              ) : (
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <Link
                    href="/auth/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex min-h-[44px] items-center justify-center rounded-lg border border-[var(--border-strong)] text-sm font-semibold"
                  >
                    Sign in
                  </Link>
                  <Link
                    href="/auth/register"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex min-h-[44px] items-center justify-center rounded-lg bg-[#123D56] text-sm font-semibold text-white dark:bg-[#24B6A5] dark:text-[#06201D]"
                  >
                    Create account
                  </Link>
                </div>
              )}
            </div>
          </div>
        ) : null}
      </header>

      <main className="flex-1 pb-20 lg:pb-0">{children}</main>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-[var(--border-default)] bg-[var(--bg-card)] lg:hidden"
      >
        <Link
          href="/map"
          className={`flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-xs font-medium ${
            pathname === "/map"
              ? "text-[#123D56] dark:text-[#24B6A5]"
              : "text-[var(--text-secondary)]"
          }`}
        >
          <Map className="h-5 w-5" strokeWidth={2} />
          <span>Map</span>
        </Link>
        <Link
          href="/report"
          className="flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-xs font-medium text-[#198E80] dark:text-[#24B6A5]"
        >
          <PlusCircle className="h-5 w-5" strokeWidth={2} />
          <span>Report</span>
        </Link>
        {isAuthenticated ? (
          <>
            <Link
              href="/dashboard"
              className={`flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-xs font-medium ${
                pathname === "/dashboard"
                  ? "text-[#123D56] dark:text-[#24B6A5]"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              <LayoutDashboard className="h-5 w-5" strokeWidth={2} />
              <span>Dashboard</span>
            </Link>
            <Link
              href="/notifications"
              className={`relative flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-xs font-medium ${
                pathname === "/notifications"
                  ? "text-[#123D56] dark:text-[#24B6A5]"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              <Bell className="h-5 w-5" strokeWidth={2} />
              <span>Alerts</span>
              {(me?.unreadNotifications ?? 0) > 0 ? (
                <span className="absolute top-1.5 right-6 rounded-full bg-[#F1B84B] px-1.5 text-[10px] font-bold text-[#271900]">
                  {me?.unreadNotifications}
                </span>
              ) : null}
            </Link>
          </>
        ) : (
          <>
            <Link
              href="/auth/login"
              className="flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-xs font-medium text-[var(--text-secondary)]"
            >
              <LogIn className="h-5 w-5" strokeWidth={2} />
              <span>Sign in</span>
            </Link>
            <Link
              href="/auth/register"
              className="flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-xs font-medium text-[var(--text-secondary)]"
            >
              <UserPlus className="h-5 w-5" strokeWidth={2} />
              <span>Register</span>
            </Link>
          </>
        )}
      </nav>

      <footer className="hidden border-t border-[var(--border-default)] bg-[var(--bg-card)] py-8 lg:block">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 text-sm text-[var(--text-secondary)]">
          <div>
            <p className="font-semibold text-[var(--text-primary)]">RoadWatch — {APP_TAGLINE}</p>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              Community-powered road-condition intelligence · Initial Pilot: {INITIAL_PILOT_AREA}
            </p>
          </div>
          <div className="flex items-center gap-5">
            <Link href="/map" className="hover:text-[var(--text-primary)]">
              Ogbomoso Map
            </Link>
            <Link href="/report" className="hover:text-[var(--text-primary)]">
              Report Hazard
            </Link>
            {isAuthenticated ? (
              <>
                <Link href="/dashboard" className="hover:text-[var(--text-primary)]">
                  Dashboard
                </Link>
                <Link href="/notifications" className="hover:text-[var(--text-primary)]">
                  Notifications
                </Link>
              </>
            ) : (
              <>
                <Link href="/auth/login" className="hover:text-[var(--text-primary)]">
                  Sign in
                </Link>
                <Link href="/auth/register" className="hover:text-[var(--text-primary)]">
                  Create account
                </Link>
              </>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
