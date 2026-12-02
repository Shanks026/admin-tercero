import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// The Admin portal's own tables and functions live in the `admin` schema
// (Tercero spec #220). Use this client for them; product tables
// (agency_subscriptions, agency_members, app_config, user_feedback) stay on
// `supabase`.
export const adminDb = supabase.schema("admin");
