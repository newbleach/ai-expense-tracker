import { createClient } from '@supabase/supabase-js';

let supabase;

export function getSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key || url.includes('YOUR_PROJECT_REF') || key.includes('REPLACE_ME')) {
    return null;
  }

  if (!supabase) {
    supabase = createClient(url, key, {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true
      }
    });
  }

  return supabase;
}
