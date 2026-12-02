import type { ApiErrorResponse, ApiSuccessResponse, PaginationMeta } from "@roadwatch/shared";
import { env } from "./env";
import { getSupabaseBrowserClient } from "./supabase";

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  signal?: AbortSignal;
  timeoutMs?: number;
  requireAuth?: boolean;
}

async function getAccessToken(): Promise<string | null> {
  if (typeof window === "undefined") return null;
  const supabase = getSupabaseBrowserClient();
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

export async function apiRequest<T, M = PaginationMeta>(
  path: string,
  options: RequestOptions = {}
): Promise<{ data: T; meta?: M }> {
  const { method = "GET", body, signal, timeoutMs = 45000, requireAuth = false } = options;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  const onAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) {
      clearTimeout(timeout);
      throw new ApiClientError(0, "ABORTED", "Request was cancelled");
    }
    signal.addEventListener("abort", onAbort, { once: true });
  }

  try {
    const token = await getAccessToken();
    if (requireAuth && !token) {
      throw new ApiClientError(401, "UNAUTHORIZED", "Please sign in to continue.");
    }

    const headers: Record<string, string> = {
      Accept: "application/json",
    };
    if (body !== undefined) {
      headers["Content-Type"] = "application/json";
    }
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const baseUrl = env.NEXT_PUBLIC_API_URL.replace(/\/$/, "");
    const normalizedPath = path.startsWith("/") ? path : `/${path}`;
    const response = await fetch(`${baseUrl}${normalizedPath}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    const json = (await response.json().catch(() => null)) as
      ApiSuccessResponse<T, M> | ApiErrorResponse | null;

    if (!response.ok || !json || !json.success) {
      const errObj = json && !json.success ? json.error : undefined;
      throw new ApiClientError(
        response.status,
        errObj?.code ?? "API_ERROR",
        errObj?.message ?? `Request failed with status ${response.status}`,
        errObj?.details
      );
    }

    return { data: json.data, meta: json.meta };
  } catch (err) {
    if (err instanceof ApiClientError) {
      throw err;
    }
    if (err instanceof Error && err.name === "AbortError") {
      if (signal?.aborted) {
        throw new ApiClientError(0, "ABORTED", "Request was cancelled");
      }
      throw new ApiClientError(
        0,
        "TIMEOUT_OR_ABORTED",
        "The server took too long to respond (it may be waking up). Please try again."
      );
    }
    throw new ApiClientError(
      0,
      "NETWORK_ERROR",
      "Unable to reach the RoadWatch server. Check your internet connection and try again."
    );
  } finally {
    clearTimeout(timeout);
    if (signal) {
      signal.removeEventListener("abort", onAbort);
    }
  }
}
