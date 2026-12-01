"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  LayoutDashboard,
  LogOut,
  Map,
  Menu,
  PlusCircle,
  Shield,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { APP_TAGLINE, INITIAL_PILOT_AREA } from "@roadwatch/shared";
import { useAuth } from "@/components/providers/AuthProvider";
import { ThemeToggle } from "@/components/ui/ThemeToggle";

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { isAuthenticated, isModerator, isAdmin, me, signOut } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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
              <div className="hidden items-center gap-2 sm:flex">
                <Link
                  href="/dashboard"
                  className="inline-flex min-h-[44px] items-center rounded-lg border border-[var(--border-default)] px-3 py-1.5 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                >
                  {me?.profile.display_name ?? "Account"}
                </Link>
                <button
                  type="button"
                  onClick={() => void signOut()}
                  aria-label="Sign out"
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-[var(--border-default)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                >
                  <LogOut className="h-4 w-4" strokeWidth={2} />
                </button>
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
                  Register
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
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    void signOut();
                  }}
                  className="flex min-h-[44px] items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium text-red-700 hover:bg-red-50 dark:text-red-300 dark:hover:bg-red-950/40"
                >
                  <LogOut className="h-4 w-4" strokeWidth={2} />
                  Sign out
                </button>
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
                    Register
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
          className="flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-xs font-medium text-[var(--text-secondary)]"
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
        <Link
          href="/dashboard"
          className="flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-xs font-medium text-[var(--text-secondary)]"
        >
          <LayoutDashboard className="h-5 w-5" strokeWidth={2} />
          <span>Dashboard</span>
        </Link>
        <Link
          href="/notifications"
          className="relative flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-xs font-medium text-[var(--text-secondary)]"
        >
          <Bell className="h-5 w-5" strokeWidth={2} />
          <span>Alerts</span>
          {(me?.unreadNotifications ?? 0) > 0 ? (
            <span className="absolute top-1.5 right-6 rounded-full bg-[#F1B84B] px-1.5 text-[10px] font-bold text-[#271900]">
              {me?.unreadNotifications}
            </span>
          ) : null}
        </Link>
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
            <Link href="/auth/login" className="hover:text-[var(--text-primary)]">
              Sign in
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
