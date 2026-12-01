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
import type { Session, User } from "@supabase/supabase-js";
import type { UserRole } from "@roadwatch/shared";
import { apiRequest, ApiClientError } from "@/lib/apiClient";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import type { MeResponse } from "@/types/api";

export type ProfileStatus =
  | "idle"
  | "loading"
  | "loaded"
  | "missing_profile"
  | "inactive"
  | "unauthorized"
  | "network_error"
  | "error";

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  me: MeResponse | null;
  loading: boolean;
  profileLoading: boolean;
  profileStatus: ProfileStatus;
  profileError: string | null;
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
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileStatus, setProfileStatus] = useState<ProfileStatus>("idle");
  const [profileError, setProfileError] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const loadMe = useCallback(async () => {
    setProfileLoading(true);
    setProfileStatus("loading");
    setProfileError(null);
    setAuthError(null);
    try {
      const { data } = await apiRequest<MeResponse>("/me", { requireAuth: true });
      setMe(data);
      setProfileStatus("loaded");
    } catch (err) {
      setMe(null);
      if (err instanceof ApiClientError) {
        if (err.code === "ACCOUNT_INACTIVE") {
          setProfileStatus("inactive");
          setAuthError(err.message);
          setProfileError(err.message);
        } else if (err.code === "PROFILE_NOT_FOUND") {
          setProfileStatus("missing_profile");
          setProfileError("Your user profile has not been provisioned in the database yet.");
        } else if (err.status === 401) {
          setProfileStatus("unauthorized");
          setProfileError(err.message);
        } else if (err.status === 0 || err.status === 503) {
          setProfileStatus("network_error");
          setProfileError(err.message);
        } else {
          setProfileStatus("error");
          setProfileError(err.message);
        }
      } else {
        setProfileStatus("network_error");
        setProfileError("Unable to reach the RoadWatch backend.");
      }
    } finally {
      setProfileLoading(false);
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
        setLoading(false);
        if (data.session) {
          await loadMe();
        }
      })
      .catch(() => {
        if (mounted) setLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      setLoading(false);
      if (nextSession) {
        await loadMe();
      } else {
        setMe(null);
        setProfileStatus("idle");
        setProfileError(null);
        setAuthError(null);
      }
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
    setProfileStatus("idle");
    setProfileError(null);
    setAuthError(null);
  }, []);

  const roles = useMemo(() => me?.roles ?? [], [me]);
  const hasRole = useCallback((role: UserRole) => roles.includes(role), [roles]);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      me,
      loading,
      profileLoading,
      profileStatus,
      profileError,
      authError,
      // Supabase session determines authentication; backend profile is independent
      isAuthenticated: Boolean(session),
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
    [
      session,
      me,
      loading,
      profileLoading,
      profileStatus,
      profileError,
      authError,
      roles,
      hasRole,
      loadMe,
      signOut,
    ]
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
