import { createClient } from "@supabase/supabase-js";
import { env } from "./env.js";

/**
 * Server-only Supabase client using service_role credentials.
 * Never import this module in frontend code or expose its key.
 */
export const supabaseAdmin = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
});
