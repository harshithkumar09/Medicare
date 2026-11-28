import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() ?? '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? '';

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    supabaseUrl.startsWith('https://') &&
    !supabaseUrl.includes('YOUR_SUPABASE')
);

export const supabaseConfigStatus = {
  configured: isSupabaseConfigured,
  missingVars: [
    ...(!supabaseUrl ? ['VITE_SUPABASE_URL'] : []),
    ...(!supabaseAnonKey ? ['VITE_SUPABASE_ANON_KEY'] : []),
  ],
};

let _client: SupabaseClient | null = null;

if (isSupabaseConfigured) {
  _client = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      flowType: 'pkce',
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
}

export const supabase: SupabaseClient | null = _client;

export function requireSupabase(): SupabaseClient {
  if (!_client) {
    throw new Error(
      'Supabase is not configured. Please set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.'
    );
  }
  return _client;
}
