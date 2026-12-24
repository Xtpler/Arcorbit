import { createClient } from 'npm:@supabase/supabase-js@2'
import { isAnonToken } from '../_shared/auth.ts'

const corsHeaders = {
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Vary': 'Origin',
}

function response(body: Record<string, unknown>, status: number, origin: string | null): Response {
  const headers = new Headers(corsHeaders)
  headers.set('Content-Type', 'application/json')
  if (origin) headers.set('Access-Control-Allow-Origin', origin)
  return new Response(JSON.stringify(body), { status, headers })
}

Deno.serve(async (request) => {
  const origin = request.headers.get('origin')
  const configuredOrigins = Deno.env.get('ALLOWED_ORIGINS')?.split(',').map((item) => item.trim()) ?? []
  if (!configuredOrigins.length || configuredOrigins.some((item) => !item)) {
    return response({ error: 'Admin service is unavailable.' }, 503, null)
  }
  if (origin && !configuredOrigins.includes(origin)) {
    return response({ error: 'Origin is not allowed.' }, 403, null)
  }
  const allowedOrigin = origin && configuredOrigins.includes(origin) ? origin : null
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: { ...corsHeaders, ...(allowedOrigin ? { 'Access-Control-Allow-Origin': allowedOrigin } : {}) } })
  }
  if (request.method !== 'POST') {
    return response({ error: 'Method not allowed.' }, 405, allowedOrigin)
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return response({ error: 'Admin service is unavailable.' }, 503, allowedOrigin)
  }

  const authHeader = request.headers.get('authorization') ?? ''
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : ''
  if (!token || isAnonToken(token, anonKey)) {
    return response({ error: 'Authentication is required.' }, 401, allowedOrigin)
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const { data: userData, error: userError } = await userClient.auth.getUser(token)
  if (userError || !userData.user) {
    return response({ error: 'Authentication is required.' }, 401, allowedOrigin)
  }
  const { data: isAdmin, error: roleError } = await userClient.rpc('has_role', {
    _user_id: userData.user.id,
    _role: 'admin',
  })
  if (roleError) {
    return response({ error: 'Administrator access could not be verified.' }, 503, allowedOrigin)
  }
  if (isAdmin !== true) {
    return response({ error: 'Administrator access is required.' }, 403, allowedOrigin)
  }

  try {
    const result = await fetch(`${supabaseUrl.replace(/\/$/, '')}/functions/v1/notify-owner`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${serviceRoleKey}`,
        apikey: serviceRoleKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        reference: `TEST-${Date.now().toString(36).toUpperCase()}`,
        projectType: 'Test notification',
        summary: 'Administrator requested a delivery test from Arcorbit Admin.',
        test: true,
        adminId: userData.user.id,
      }),
    })
    const payload: unknown = await result.json().catch(() => null)
    if (!result.ok || typeof payload !== 'object' || payload === null) {
      return response({ error: 'The test notification could not be sent.' }, 502, allowedOrigin)
    }
    return response(payload as Record<string, unknown>, 200, allowedOrigin)
  } catch {
    return response({ error: 'The test notification could not be sent.' }, 502, allowedOrigin)
  }
})
