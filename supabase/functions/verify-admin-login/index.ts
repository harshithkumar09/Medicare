// Supabase Edge Function: verify-admin-login
// Deploy: supabase functions deploy verify-admin-login
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const failedAttempts = new Map<string, { count: number; lockedUntil: number }>();
const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 5 * 60 * 1000;

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';

    if (!supabaseUrl || !serviceRoleKey || !anonKey) {
      return new Response(
        JSON.stringify({ error: 'Server configuration missing' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const authHeader = req.headers.get('Authorization') ?? '';
    const clientIp = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';

    const throttle = failedAttempts.get(clientIp);
    if (throttle && throttle.lockedUntil > Date.now()) {
      const retryAfterSec = Math.ceil((throttle.lockedUntil - Date.now()) / 1000);
      return new Response(
        JSON.stringify({
          authorized: false,
          error: `Too many unauthorized attempts. Please wait ${retryAfterSec}s before trying again.`,
        }),
        { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const {
      data: { user },
      error: userError,
    } = await userClient.auth.getUser();

    if (userError || !user) {
      return new Response(
        JSON.stringify({ authorized: false, error: 'Authentication required' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const { data: roleRows, error: roleError } = await adminClient
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id);

    if (roleError) {
      return new Response(
        JSON.stringify({ authorized: false, error: 'Role verification failed' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const roles = (roleRows ?? []).map((r: { role: string }) => r.role);
    const authorized = roles.includes('admin') || roles.includes('staff');

    await adminClient.from('audit_logs').insert({
      actor_id: user.id,
      actor_role: authorized ? (roles.includes('admin') ? 'admin' : 'staff') : 'patient',
      action: authorized ? 'admin_login_verified' : 'admin_login_denied',
      target_type: 'auth',
      target_id: user.id,
      outcome: authorized ? 'success' : 'denied',
      metadata: { ip: clientIp, email: user.email ?? null },
    });

    if (!authorized) {
      const prev = failedAttempts.get(clientIp) ?? { count: 0, lockedUntil: 0 };
      const nextCount = prev.count + 1;
      failedAttempts.set(clientIp, {
        count: nextCount,
        lockedUntil: nextCount >= MAX_ATTEMPTS ? Date.now() + LOCKOUT_MS : 0,
      });

      return new Response(
        JSON.stringify({
          authorized: false,
          roles,
          error: 'This account is not authorized for the admin portal',
        }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    failedAttempts.delete(clientIp);
    return new Response(
      JSON.stringify({ authorized: true, roles }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch {
    return new Response(
      JSON.stringify({ authorized: false, error: 'Unexpected verification error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
