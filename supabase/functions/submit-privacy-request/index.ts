import { createClient } from 'npm:@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Vary': 'Origin',
}
const TYPES = new Set(['access', 'correction', 'deletion', 'consent', 'other'])

function response(body: Record<string, unknown>, status: number, origin: string | null): Response {
  const headers = new Headers(corsHeaders)
  headers.set('Content-Type', 'application/json')
  if (origin) headers.set('Access-Control-Allow-Origin', origin)
  return new Response(JSON.stringify(body), { status, headers })
}
function hexToBytes(value: string): Uint8Array {
  return new Uint8Array((value.match(/.{2}/g) ?? []).map((byte) => Number.parseInt(byte, 16)))
}
function sanitize(value: string): string {
  return Array.from(value.normalize('NFKC')).filter((c) => {
    const p = c.codePointAt(0) ?? 0
    return !(p <= 8 || p === 11 || p === 12 || (p >= 14 && p <= 31) || p === 127)
  }).join('').trim()
}
async function validateTicket(ticket: string, secret: string): Promise<boolean> {
  const [issuedAtValue, nonce, signatureHex, ...extra] = ticket.split('.')
  const issuedAt = Number(issuedAtValue)
  if (extra.length > 0 || !Number.isSafeInteger(issuedAt) || !nonce || !/^[a-f0-9]{64}$/.test(signatureHex ?? '') || Date.now() - issuedAt < 3000 || Date.now() - issuedAt > 30 * 60 * 1000) return false
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify'])
  return crypto.subtle.verify('HMAC', key, hexToBytes(signatureHex), new TextEncoder().encode(`${issuedAt}.${nonce}`))
}

Deno.serve(async (request) => {
  const origin = request.headers.get('origin')
  const configuredOrigins = Deno.env.get('ALLOWED_ORIGINS')?.split(',').map((item) => item.trim()) ?? []
  if (!configuredOrigins.length || configuredOrigins.some((item) => !item)) return response({ error: 'Request service is unavailable.', code: 'unavailable' }, 503, null)
  if (origin && !configuredOrigins.includes(origin)) return response({ error: 'Origin is not allowed.', code: 'origin_not_allowed' }, 403, null)
  const allowedOrigin = origin && configuredOrigins.includes(origin) ? origin : null
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...corsHeaders, ...(allowedOrigin ? { 'Access-Control-Allow-Origin': allowedOrigin } : {}) } })
  if (request.method !== 'POST') return response({ error: 'Method not allowed.', code: 'invalid_input' }, 405, allowedOrigin)
  if (Number(request.headers.get('content-length') ?? 0) > 16_384) return response({ error: 'Request is too large.', code: 'invalid_input' }, 413, allowedOrigin)

  let payload: unknown
  try { payload = await request.json() } catch { return response({ error: 'Invalid request.', code: 'invalid_input' }, 400, allowedOrigin) }
  if (typeof payload !== 'object' || payload === null) return response({ error: 'Invalid request.', code: 'invalid_input' }, 400, allowedOrigin)
  const r = payload as Record<string, unknown>
  const name = typeof r.name === 'string' ? sanitize(r.name) : ''
  const email = typeof r.email === 'string' ? sanitize(r.email) : ''
  const requestType = typeof r.requestType === 'string' ? sanitize(r.requestType) : ''
  const details = typeof r.details === 'string' ? sanitize(r.details) : ''
  const ticket = typeof r.formTicket === 'string' ? r.formTicket : ''
  const turnstileToken = typeof r.turnstileToken === 'string' ? r.turnstileToken : ''
  const honeypot = typeof r.companyWebsite === 'string' ? r.companyWebsite : ''
  if (honeypot) return response({ success: true }, 200, allowedOrigin)
  if (name.length < 2 || name.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || !TYPES.has(requestType) || details.length < 5 || details.length > 2000 || ticket.length > 200 || !turnstileToken) {
    return response({ error: 'Invalid request fields.', code: 'invalid_input' }, 400, allowedOrigin)
  }

  const verificationSecret = Deno.env.get('TURNSTILE_SECRET_KEY')
  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!verificationSecret || !supabaseUrl || !serviceRoleKey) return response({ error: 'Request service is unavailable.', code: 'unavailable' }, 503, allowedOrigin)
  if (!await validateTicket(ticket, verificationSecret)) return response({ error: 'Please wait and try again.', code: 'turnstile_failed' }, 400, allowedOrigin)
  const sourceIp = request.headers.get('cf-connecting-ip') ?? request.headers.get('x-real-ip') ?? request.headers.get('x-forwarded-for')?.split(',').pop()?.trim()
  if (!sourceIp) return response({ error: 'Request service is unavailable.', code: 'unavailable' }, 503, allowedOrigin)
  try {
    const verification = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: new URLSearchParams({ secret: verificationSecret, response: turnstileToken, remoteip: sourceIp }) })
    const result = await verification.json() as { success?: boolean }
    if (!verification.ok || result.success !== true) return response({ error: 'Please complete verification and try again.', code: 'turnstile_failed' }, 400, allowedOrigin)
    const ipHash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sourceIp))), (byte) => byte.toString(16).padStart(2, '0')).join('')
    const serviceClient = createClient(supabaseUrl, serviceRoleKey, { auth: { autoRefreshToken: false, persistSession: false } })
    const { data: rateAllowed, error: rateError } = await serviceClient.rpc('consume_project_request_rate_limit', { _ip_hash: ipHash })
    if (rateError) return response({ error: 'Request service is unavailable.', code: 'unavailable' }, 503, allowedOrigin)
    if (!rateAllowed) return response({ error: 'Too many requests.', code: 'rate_limited' }, 429, allowedOrigin)
    const { error } = await serviceClient.from('privacy_requests').insert({ name, email, request_type: requestType, details })
    if (error) return response({ error: 'Submission could not be saved.', code: 'unavailable' }, 503, allowedOrigin)
    return response({ success: true }, 200, allowedOrigin)
  } catch {
    return response({ error: 'Request service is temporarily unavailable.', code: 'unavailable' }, 503, allowedOrigin)
  }
})
