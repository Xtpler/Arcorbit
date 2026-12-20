import { createClient } from 'npm:@supabase/supabase-js@2'

interface OwnerNotification {
  reference: string
  projectType: string
  summary: string
  name?: string
  contact?: string
  contactEmail?: string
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
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(record.contactEmail)))
}

async function sendWithRetry(url: string, headers: HeadersInit, payload: unknown) {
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
      if (response.ok) {
        const result: unknown = await response.json().catch(() => undefined)
        if (
          typeof result !== 'object' ||
          result === null ||
          !('ok' in result) ||
          result.ok !== false
        ) {
          return true
        }
      }
    } catch {
      // Notification failures are isolated from the saved submission.
    } finally {
      clearTimeout(timeoutId)
    }
  }
  console.error('External notification delivery failed.')
  return false
}

Deno.serve(async (request) => {
  if (request.method !== 'POST') {
    return new Response(null, { status: 405 })
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!supabaseUrl || !serviceRoleKey) {
    return new Response(null, { status: 503 })
  }
  if (request.headers.get('authorization') !== `Bearer ${serviceRoleKey}`) {
    return new Response(null, { status: 401 })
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
  const channelEnabled = (name: 'telegram' | 'email', defaultValue: boolean) => {
    if (typeof channels !== 'object' || channels === null || Array.isArray(channels)) {
      return defaultValue
    }
    const value = (channels as Record<string, unknown>)[name]
    return typeof value === 'boolean' ? value : defaultValue
  }

  const telegramToken = Deno.env.get('TELEGRAM_BOT_TOKEN')
  const telegramChatId = Deno.env.get('TELEGRAM_CHAT_ID')
  const telegramEnabled = channelEnabled('telegram', true)
  if (telegramEnabled && telegramToken && telegramChatId) {
    const text = [
      `Arcorbit request ${payload.reference}`,
      `Project: ${payload.projectType}`,
      `Summary: ${payload.summary}`,
      payload.name ? `Name: ${payload.name}` : '',
      payload.contact ? `Reply via: ${payload.contact}` : '',
    ].filter(Boolean).join('\n')
    await sendWithRetry(
      `https://api.telegram.org/bot${telegramToken}/sendMessage`,
      { 'Content-Type': 'application/json' },
      { chat_id: telegramChatId, text },
    )
  }

  const resendKey = Deno.env.get('RESEND_API_KEY')
  const ownerEmail = Deno.env.get('OWNER_EMAIL')
  if (channelEnabled('email', false) && resendKey && ownerEmail) {
    await sendWithRetry('https://api.resend.com/emails', {
      Authorization: `Bearer ${resendKey}`,
      'Content-Type': 'application/json',
    }, {
      from: 'Arcorbit <notifications@arcorbit.dev>',
      to: [ownerEmail],
      subject: `New project request ${payload.reference}`,
      text: [
        `Project: ${payload.projectType}`,
        `Summary: ${payload.summary}`,
        payload.name ? `Name: ${payload.name}` : '',
        payload.contact ? `Reply via: ${payload.contact}` : '',
      ].filter(Boolean).join('\n'),
    })
  }

  if (resendKey && payload.contactEmail) {
    await sendWithRetry('https://api.resend.com/emails', {
      Authorization: `Bearer ${resendKey}`,
      'Content-Type': 'application/json',
    }, {
      from: 'Arcorbit <notifications@arcorbit.dev>',
      to: [payload.contactEmail],
      subject: `We received your request ${payload.reference}`,
      text: `Thank you for contacting Arcorbit. We received your project request and will follow up. Reference: ${payload.reference}.`,
    })
  }

  return new Response(null, { status: 204 })
})
