import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";

function sanitizeNextPath(rawNext: string | null): string {
  if (!rawNext || !rawNext.startsWith("/") || rawNext.startsWith("//")) {
    return "/dashboard";
  }
  return rawNext;
}

function redirectToLoginWithError(origin: string, message: string): NextResponse {
  const url = new URL("/auth/login", origin);
  url.searchParams.set("error", message);
  return NextResponse.redirect(url);
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const oauthError = searchParams.get("error_description") ?? searchParams.get("error");
  if (oauthError) {
    return redirectToLoginWithError(
      origin,
      `Authentication was cancelled or failed: ${oauthError}`
    );
  }

  const nextPath = sanitizeNextPath(searchParams.get("next"));
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;

  const supabase = await createSupabaseServerClient();

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      const friendly = error.message.toLowerCase().includes("code verifier")
        ? "Missing or expired PKCE verification session. Please restart sign-in."
        : error.message;
      return redirectToLoginWithError(origin, friendly);
    }
    return NextResponse.redirect(new URL(nextPath, origin));
  }

  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (error) {
      return redirectToLoginWithError(origin, error.message);
    }
    const target = type === "recovery" ? "/auth/reset-password" : nextPath;
    return NextResponse.redirect(new URL(target, origin));
  }

  return redirectToLoginWithError(
    origin,
    "Authentication callback is missing a verification code. Please sign in again."
  );
}
