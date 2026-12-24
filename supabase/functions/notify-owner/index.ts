import { createClient } from 'npm:@supabase/supabase-js@2'
import { isAnonToken } from '../_shared/auth.ts'

interface OwnerNotification {
  reference: string
  projectType: string
  summary: string
  name?: string
  contact?: string
  contactEmail?: string
  test?: boolean
  adminId?: string
}

interface ChannelResult {
  status: 'sent' | 'failed' | 'skipped'
  reason?: string
}

interface DeliveryOutcome {
  ok: boolean
  errorCode: string | null
}

function isOwnerNotification(value: unknown): value is OwnerNotification {
  if (typeof value !== 'object' || value === null) return false
  const record = value as Record<string, unknown>
  return typeof record.reference === 'string' &&
    record.reference.length <= 40 &&
    typeof record.projectType === 'string' &&
    record.projectType.length <= 80 &&
    typeof record.summary === 'string' &&
    record.summary.length <= 300 &&
    (record.name === undefined ||
      (typeof record.name === 'string' && record.name.length <= 120)) &&
    (record.contact === undefined ||
      (typeof record.contact === 'string' && record.contact.length <= 254)) &&
    (record.contactEmail === undefined ||
      (typeof record.contactEmail === 'string' &&
        record.contactEmail.length <= 254 &&
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(record.contactEmail))) &&
    (record.test === undefined || typeof record.test === 'boolean') &&
    (record.adminId === undefined ||
      (typeof record.adminId === 'string' &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(record.adminId)))
}

async function deliver(url: string, headers: HeadersInit, payload: unknown): Promise<DeliveryOutcome> {
  let lastStatus: number | null = null
  let lastError: 'timeout' | 'network_error' | null = null
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 3000)
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        signal: controller.signal,
      })
      lastStatus = response.status
      if (response.ok) {
        const result: unknown = await response.json().catch(() => undefined)
        if (
          typeof result !== 'object' ||
          result === null ||
          !('ok' in result) ||
          result.ok !== false
        ) {
          return { ok: true, errorCode: null }
        }
      }
    } catch (error) {
      lastError = error instanceof Error && error.name === 'AbortError' ? 'timeout' : 'network_error'
    } finally {
      clearTimeout(timeoutId)
    }
  }
  return {
    ok: false,
    errorCode: lastStatus !== null ? `http_${lastStatus}` : (lastError ?? 'network_error'),
  }
}

Deno.serve(async (request) => {
  if (request.method !== 'POST') {
    return new Response(null, { status: 405 })
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  if (!supabaseUrl || !serviceRoleKey) {
    return new Response(null, { status: 503 })
  }

  const authHeader = request.headers.get('authorization') ?? ''
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : ''
  const isServiceCall = token === serviceRoleKey
  let authenticatedAdminId: string | null = null
  if (!isServiceCall) {
    if (!token || !anonKey || isAnonToken(token, anonKey)) {
      return new Response(null, { status: 401 })
    }
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { autoRefreshToken: false, persistSession: false },
    })
    const { data: userData, error: userError } = await userClient.auth.getUser(token)
    if (userError || !userData.user) {
      return new Response(null, { status: 401 })
    }
    const { data: isAdmin } = await userClient.rpc('has_role', {
      _user_id: userData.user.id,
      _role: 'admin',
    })
    if (isAdmin !== true) {
      return new Response(null, { status: 403 })
    }
    authenticatedAdminId = userData.user.id
  }

  let payload: unknown
  try {
    payload = await request.json()
  } catch {
    return new Response(null, { status: 400 })
  }
  if (!isOwnerNotification(payload)) {
    return new Response(null, { status: 400 })
  }
  const isTest = payload.test === true
  const testAdminId = authenticatedAdminId ?? payload.adminId ?? null
  if (isTest && !testAdminId) {
    return new Response(null, { status: 400 })
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const { data: setting, error: settingsError } = await supabase
    .from('site_settings')
    .select('value')
    .eq('key', 'notification_channels')
    .maybeSingle()
  if (settingsError) {
    console.error('Notification channel settings could not be loaded.')
    return new Response(null, { status: 503 })
  }

  const channels = setting?.value
  const channelEnabled = (name: 'telegram' | 'webhook' | 'email' | 'in_app', defaultValue: boolean) => {
    if (typeof channels !== 'object' || channels === null || Array.isArray(channels)) {
      return defaultValue
    }
    const value = (channels as Record<string, unknown>)[name]
    return typeof value === 'boolean' ? value : defaultValue
  }

  const results: Record<'in_app' | 'telegram' | 'webhook' | 'email', ChannelResult> = {
    in_app: { status: 'skipped', reason: 'not_requested' },
    telegram: { status: 'skipped', reason: 'not_requested' },
    webhook: { status: 'skipped', reason: 'not_requested' },
    email: { status: 'skipped', reason: 'not_requested' },
  }
  const context = isTest ? 'test' : 'owner'
  const record = async (channel: keyof typeof results, result: ChannelResult) => {
    try {
      await supabase.from('notification_deliveries').insert({
        channel,
        status: result.status,
        error_code: result.reason ? result.reason.slice(0, 80) : null,
        context,
      })
    } catch {
      // Delivery logging must never affect the caller.
    }
  }
  const reportFailure = async (channel: keyof typeof results, code: string) => {
    results[channel] = { status: 'failed', reason: code }
    console.error(`External notification delivery failed (${channel}).`, code)
    await record(channel, results[channel])
    try {
      const refCode = `ERR-${crypto.randomUUID().replace(/-/g, '').slice(0, 6).toUpperCase()}`
      await supabase.from('error_logs').insert({
        route: 'notify-owner',
        message: `notify_delivery_failed:${channel}:${code}`.slice(0, 300),
        ref_code: refCode,
        user_agent: 'edge-function',
      })
    } catch {
      // Error reporting must never affect the caller.
    }
  }

  if (isTest && testAdminId) {
    if (!channelEnabled('in_app', true)) {
      results.in_app = { status: 'skipped', reason: 'channel_disabled' }
    } else {
      const { error } = await supabase.from('notifications').insert({
        user_id: testAdminId,
        recipient_id: testAdminId,
        type: 'general',
        title: 'Test notification',
        title_ar: 'إشعار تجريبي',
        title_en: 'Test notification',
        body: 'This is a delivery test from Arcorbit Admin.',
        link: '/admin?section=notifications',
      })
      results.in_app = error
        ? { status: 'failed', reason: 'database_error' }
        : { status: 'sent' }
    }
    await record('in_app', results.in_app)
  }

  const telegramToken = Deno.env.get('TELEGRAM_BOT_TOKEN')
  const telegramChatId = Deno.env.get('TELEGRAM_CHAT_ID')
  if (!channelEnabled('telegram', true)) {
    results.telegram = { status: 'skipped', reason: 'channel_disabled' }
    await record('telegram', results.telegram)
  } else if (!telegramToken || !telegramChatId) {
    results.telegram = { status: 'skipped', reason: 'not_configured' }
    await record('telegram', results.telegram)
  } else {
    const text = [
      `Arcorbit ${isTest ? 'test notification' : 'request'} ${payload.reference}`,
      `Project: ${payload.projectType}`,
      `Summary: ${payload.summary}`,
      payload.name ? `Name: ${payload.name}` : '',
      payload.contact ? `Reply via: ${payload.contact}` : '',
    ].filter(Boolean).join('\n')
    const outcome = await deliver(
      `https://api.telegram.org/bot${telegramToken}/sendMessage`,
      { 'Content-Type': 'application/json' },
      { chat_id: telegramChatId, text },
    )
    if (outcome.ok) {
      results.telegram = { status: 'sent' }
      await record('telegram', results.telegram)
    } else {
      await reportFailure('telegram', outcome.errorCode ?? 'network_error')
    }
  }

  const webhookUrl = Deno.env.get('OWNER_WEBHOOK_URL')
  if (!channelEnabled('webhook', true)) {
    results.webhook = { status: 'skipped', reason: 'channel_disabled' }
    await record('webhook', results.webhook)
  } else if (!webhookUrl) {
    results.webhook = { status: 'skipped', reason: 'not_configured' }
    await record('webhook', results.webhook)
  } else {
    const outcome = await deliver(webhookUrl, { 'Content-Type': 'application/json' }, {
      reference: payload.reference,
      projectType: payload.projectType,
      summary: payload.summary,
      name: payload.name ?? null,
      contact: payload.contact ?? null,
      test: isTest,
    })
    if (outcome.ok) {
      results.webhook = { status: 'sent' }
      await record('webhook', results.webhook)
    } else {
      await reportFailure('webhook', outcome.errorCode ?? 'network_error')
    }
  }

  const resendKey = Deno.env.get('RESEND_API_KEY')
  const ownerEmail = Deno.env.get('OWNER_EMAIL')
  if (!channelEnabled('email', false)) {
    results.email = { status: 'skipped', reason: 'channel_disabled' }
    await record('email', results.email)
  } else if (!resendKey || !ownerEmail) {
    results.email = { status: 'skipped', reason: 'not_configured' }
    await record('email', results.email)
  } else {
    const outcome = await deliver('https://api.resend.com/emails', {
      Authorization: `Bearer ${resendKey}`,
      'Content-Type': 'application/json',
    }, {
      from: 'Arcorbit <notifications@arcorbit.dev>',
      to: [ownerEmail],
      subject: isTest
        ? 'Arcorbit test notification'
        : `New project request ${payload.reference}`,
      text: [
        `Project: ${payload.projectType}`,
        `Summary: ${payload.summary}`,
        payload.name ? `Name: ${payload.name}` : '',
        payload.contact ? `Reply via: ${payload.contact}` : '',
      ].filter(Boolean).join('\n'),
    })
    if (outcome.ok) {
      results.email = { status: 'sent' }
      await record('email', results.email)
    } else {
      await reportFailure('email', outcome.errorCode ?? 'network_error')
    }
  }

  if (!isTest && resendKey && payload.contactEmail) {
    await deliver('https://api.resend.com/emails', {
      Authorization: `Bearer ${resendKey}`,
      'Content-Type': 'application/json',
    }, {
      from: 'Arcorbit <notifications@arcorbit.dev>',
      to: [payload.contactEmail],
      subject: `We received your request ${payload.reference}`,
      text: `Thank you for contacting Arcorbit. We received your project request and will follow up. Reference: ${payload.reference}.`,
    })
  }

  if (isTest) {
    return new Response(JSON.stringify({ channels: results }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  }
  return new Response(null, { status: 204 })
})
