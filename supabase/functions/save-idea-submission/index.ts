import { createClient } from 'npm:@supabase/supabase-js@2'
import { isAnonToken } from '../_shared/auth.ts'
import { scheduleOwnerNotification } from '../_shared/notify-owner.ts'

const corsHeaders = {
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Vary': 'Origin',
}
const TEMPLATES = new Set([
  'store',
  'restaurant',
  'clinic',
  'corporate',
  'education',
  'booking',
  'real-estate',
  'games',
  'portfolio',
  // Kept for older clients that still submit the previous category id.
  'business',
])

function response(
  body: Record<string, unknown>,
  status: number,
  origin: string | null,
): Response {
  const headers = new Headers(corsHeaders)
  headers.set('Content-Type', 'application/json')
  if (origin) headers.set('Access-Control-Allow-Origin', origin)
  return new Response(JSON.stringify(body), { status, headers })
}

function hexToBytes(value: string): Uint8Array {
  return new Uint8Array(
    (value.match(/.{2}/g) ?? []).map((byte) => Number.parseInt(byte, 16)),
  )
}

function sanitize(value: string): string {
  return Array.from(value.normalize('NFKC'))
    .filter((character) => {
      const codePoint = character.codePointAt(0) ?? 0
      return !(
        codePoint <= 8 ||
        codePoint === 11 ||
        codePoint === 12 ||
        (codePoint >= 14 && codePoint <= 31) ||
        codePoint === 127
      )
    })
    .join('')
    .trim()
}

async function validateTicket(ticket: string, secret: string): Promise<boolean> {
  const [issuedAtValue, nonce, signatureHex, ...extra] = ticket.split('.')
  const issuedAt = Number(issuedAtValue)
  if (
    extra.length > 0 ||
    !Number.isSafeInteger(issuedAt) ||
    !nonce ||
    !/^[a-f0-9]{64}$/.test(signatureHex ?? '') ||
    Date.now() - issuedAt < 3000 ||
    Date.now() - issuedAt > 30 * 60 * 1000
  ) return false

  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['verify'],
  )
  return crypto.subtle.verify(
    'HMAC',
    key,
    hexToBytes(signatureHex),
    new TextEncoder().encode(`${issuedAt}.${nonce}`),
  )
}


Deno.serve(async (request) => {
  const origin = request.headers.get('origin')
  const configuredOrigins = Deno.env.get('ALLOWED_ORIGINS')?.split(',').map((item) => item.trim()) ?? []
  if (!configuredOrigins.length || configuredOrigins.some((item) => !item)) {
    return response({ error: 'Request service is unavailable.', code: 'unavailable' }, 503, null)
  }
  if (origin && !configuredOrigins.includes(origin)) {
    return response({ error: 'Origin is not allowed.', code: 'origin_not_allowed' }, 403, null)
  }
  const allowedOrigin = origin && configuredOrigins.includes(origin) ? origin : null
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: { ...corsHeaders, ...(allowedOrigin ? { 'Access-Control-Allow-Origin': allowedOrigin } : {}) } })
  }
  if (request.method !== 'POST') {
    return response({ error: 'Method not allowed.', code: 'invalid_input' }, 405, allowedOrigin)
  }

  const contentLength = Number(request.headers.get('content-length') ?? 0)
  if (contentLength > 16_384) {
    return response({ error: 'Request is too large.', code: 'invalid_input' }, 413, allowedOrigin)
  }
  let payload: unknown
  try {
    payload = await request.json()
  } catch {
    return response({ error: 'Invalid request.', code: 'invalid_input' }, 400, allowedOrigin)
  }
  if (typeof payload !== 'object' || payload === null) {
    return response({ error: 'Invalid request.', code: 'invalid_input' }, 400, allowedOrigin)
  }
  const record = payload as Record<string, unknown>
  const idea = typeof record.idea === 'string' ? sanitize(record.idea) : ''
  const template = record.template
  const ticket = typeof record.formTicket === 'string' ? record.formTicket : ''
  const turnstileToken = typeof record.turnstileToken === 'string' ? record.turnstileToken : ''
  const honeypot = typeof record.companyWebsite === 'string' ? record.companyWebsite : ''
  if (honeypot) return response({ success: true }, 200, allowedOrigin)
  if (
    Array.from(idea).length < 1 ||
    Array.from(idea).length > 140 ||
    (template !== null && (typeof template !== 'string' || !TEMPLATES.has(template))) ||
    ticket.length > 200 ||
    turnstileToken.length < 1 ||
    turnstileToken.length > 4096
  ) {
    return response({ error: 'Invalid request fields.', code: 'invalid_input' }, 400, allowedOrigin)
  }

  const verificationSecret = Deno.env.get('TURNSTILE_SECRET_KEY')
  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!verificationSecret || !supabaseUrl || !anonKey || !serviceRoleKey) {
    return response({ error: 'Request service is unavailable.', code: 'unavailable' }, 503, allowedOrigin)
  }
  if (!await validateTicket(ticket, verificationSecret)) {
    return response({ error: 'Please wait and try again.', code: 'turnstile_failed' }, 400, allowedOrigin)
  }

  const sourceIp = request.headers.get('cf-connecting-ip') ??
    request.headers.get('x-real-ip') ??
    request.headers.get('x-forwarded-for')?.split(',').pop()?.trim()
  if (!sourceIp) return response({ error: 'Request service is unavailable.', code: 'unavailable' }, 503, allowedOrigin)

  try {
    const verification = await fetch(
      'https://challenges.cloudflare.com/turnstile/v0/siteverify',
      {
        method: 'POST',
        body: new URLSearchParams({
          secret: verificationSecret,
          response: turnstileToken,
          remoteip: sourceIp,
        }),
      },
    )
    const result = await verification.json() as { success?: boolean }
    if (!verification.ok || result.success !== true) {
      return response({ error: 'Please complete verification and try again.', code: 'turnstile_failed' }, 400, allowedOrigin)
    }

    const ipHash = await crypto.subtle.digest(
      'SHA-256',
      new TextEncoder().encode(sourceIp),
    )
    const hash = Array.from(new Uint8Array(ipHash), (byte) => byte.toString(16).padStart(2, '0')).join('')
    const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
    const { data: rateAllowed, error: rateError } = await serviceClient.rpc(
      'consume_project_request_rate_limit',
      { _ip_hash: hash },
    )
    if (rateError) return response({ error: 'Request service is unavailable.', code: 'unavailable' }, 503, allowedOrigin)
    if (!rateAllowed) return response({ error: 'Too many requests.', code: 'rate_limited' }, 429, allowedOrigin)

    const authorization = request.headers.get('authorization') ?? ''
    const bearerToken = authorization.replace(/^Bearer\s+/i, '').trim()
    let userId: string | null = null
    if (bearerToken && !isAnonToken(bearerToken, anonKey)) {
      const userClient = createClient(supabaseUrl, anonKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      })
      const { data, error } = await userClient.auth.getUser(bearerToken)
      if (!error && data.user) {
        userId = data.user.id
      }
      // If verification fails, continue as anonymous (public form protected by Turnstile + rate limit).
    }
    const { data: submission, error: insertError } = await serviceClient
      .from('idea_submissions')
      .insert({
        idea,
        template,
        user_id: userId,
        rate_limit_ip_hash: hash,
      })
      .select('id')
      .single()
    if (insertError || !submission) {
      return response({ error: 'Submission could not be saved.', code: 'unavailable' }, 503, allowedOrigin)
    }
    const reference = `IDEA-${submission.id.slice(0, 8).toUpperCase()}`
    scheduleOwnerNotification(supabaseUrl, serviceRoleKey, {
      reference,
      projectType: template ?? 'General idea',
      summary: idea.slice(0, 240),
    })
    return response({ reference }, 200, allowedOrigin)
  } catch {
    return response({ error: 'Request service is temporarily unavailable.', code: 'unavailable' }, 503, allowedOrigin)
  }
})
