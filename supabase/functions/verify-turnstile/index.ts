const corsHeaders = {
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Vary': 'Origin',
}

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

Deno.serve(async (request) => {
  const origin = request.headers.get('origin')
  const allowedOrigins = Deno.env.get('ALLOWED_ORIGINS')
    ?.split(',')
    .map((item) => item.trim())
    .filter(Boolean) ?? []
  if (!allowedOrigins.length) {
    return response({ error: 'Verification is unavailable.' }, 503, null)
  }
  if (origin && !allowedOrigins.includes(origin)) {
    return response({ error: 'Origin is not allowed.' }, 403, null)
  }
  const allowedOrigin = origin && allowedOrigins.includes(origin) ? origin : null
  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: { ...corsHeaders, ...(allowedOrigin ? { 'Access-Control-Allow-Origin': allowedOrigin } : {}) },
    })
  }
  if (request.method !== 'POST') {
    return response({ error: 'Method not allowed.' }, 405, allowedOrigin)
  }

  const secret = Deno.env.get('TURNSTILE_SECRET_KEY')
  if (!secret) {
    return response(
      { error: 'Verification is unavailable.' },
      503,
      allowedOrigin,
    )
  }

  let token: unknown
  try {
    const body: unknown = await request.json()
    token = typeof body === 'object' && body !== null && 'token' in body
      ? body.token
      : undefined
  } catch {
    return response({ error: 'Invalid request.' }, 400, allowedOrigin)
  }
  if (typeof token !== 'string' || token.length < 1 || token.length > 4096) {
    return response({ error: 'Invalid request.' }, 400, allowedOrigin)
  }

  try {
    const body = new URLSearchParams({
      secret,
      response: token,
      remoteip: request.headers.get('cf-connecting-ip') ??
        request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? '',
    })
    const verificationResponse = await fetch(
      'https://challenges.cloudflare.com/turnstile/v0/siteverify',
      { method: 'POST', body },
    )
    const result = await verificationResponse.json() as { success?: boolean }
    if (!verificationResponse.ok || result.success !== true) {
      return response(
        { error: 'Verification failed.' },
        400,
        allowedOrigin,
      )
    }
    return response({ success: true }, 200, allowedOrigin)
  } catch {
    return response(
      { error: 'Verification is temporarily unavailable.' },
      503,
      allowedOrigin,
    )
  }
})
