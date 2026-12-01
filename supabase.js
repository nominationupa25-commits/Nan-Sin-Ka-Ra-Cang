import { createClient } from "@supabase/supabase-js";

// These are Supabase publishable credentials. Never put a service-role/secret key here.
const SUPABASE_URL = "https://ukpukbazdbbptotohion.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_2WrSr0GmYUadKJmv_ystxA_kA6tkJuX";

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
});
