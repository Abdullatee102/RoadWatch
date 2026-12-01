"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Session } from "@supabase/supabase-js";
import type { UserRole } from "@roadwatch/shared";
import { apiRequest, ApiClientError } from "@/lib/apiClient";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import type { MeResponse } from "@/types/api";

interface AuthContextValue {
  session: Session | null;
  me: MeResponse | null;
  loading: boolean;
  authError: string | null;
  isAuthenticated: boolean;
  isModerator: boolean;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  hasRole: (role: UserRole) => boolean;
  refreshMe: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [me, setMe] = useState<MeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const loadMe = useCallback(async () => {
    try {
      const { data } = await apiRequest<MeResponse>("/me", { requireAuth: true });
      setMe(data);
      setAuthError(null);
    } catch (err) {
      if (err instanceof ApiClientError && err.code === "ACCOUNT_INACTIVE") {
        setAuthError(err.message);
      } else if (err instanceof ApiClientError && err.status === 401) {
        setMe(null);
      }
      setMe(null);
    }
  }, []);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    let mounted = true;

    supabase.auth
      .getSession()
      .then(async ({ data }) => {
        if (!mounted) return;
        setSession(data.session);
        if (data.session) {
          await loadMe();
        }
        if (mounted) setLoading(false);
      })
      .catch(() => {
        if (mounted) setLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      if (nextSession) {
        await loadMe();
      } else {
        setMe(null);
        setAuthError(null);
      }
      setLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [loadMe]);

  const signOut = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    await supabase.auth.signOut();
    setSession(null);
    setMe(null);
    setAuthError(null);
  }, []);

  const roles = useMemo(() => me?.roles ?? [], [me]);
  const hasRole = useCallback((role: UserRole) => roles.includes(role), [roles]);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      me,
      loading,
      authError,
      isAuthenticated: Boolean(session && me),
      isModerator:
        roles.includes("moderator") ||
        roles.includes("administrator") ||
        roles.includes("super_administrator"),
      isAdmin: roles.includes("administrator") || roles.includes("super_administrator"),
      isSuperAdmin: roles.includes("super_administrator"),
      hasRole,
      refreshMe: loadMe,
      signOut,
    }),
    [session, me, loading, authError, roles, hasRole, loadMe, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
