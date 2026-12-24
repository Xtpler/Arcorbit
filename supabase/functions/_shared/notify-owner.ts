import { createClient } from 'npm:@supabase/supabase-js@2'

interface OwnerNotification {
  reference: string
  projectType: string
  summary: string
  name?: string
  contact?: string
  contactEmail?: string
}

interface EdgeRuntimeWithWaitUntil {
  EdgeRuntime?: {
    waitUntil(promise: Promise<unknown>): void
  }
}

async function logNotificationFailure(
  supabaseUrl: string,
  serviceRoleKey: string,
  code: string,
): Promise<void> {
  try {
    const client = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
    const refCode = `ERR-${crypto.randomUUID().replace(/-/g, '').slice(0, 6).toUpperCase()}`
    await client.from('error_logs').insert({
      route: 'notify-owner',
      message: `notify_delivery_failed:${code}`.slice(0, 300),
      ref_code: refCode,
      user_agent: 'edge-function',
    })
  } catch {
    // Error reporting must never affect the caller.
  }
}

async function postWithRetry(
  url: string,
  headers: HeadersInit,
  body: string,
  supabaseUrl: string,
  serviceRoleKey: string,
): Promise<void> {
  let lastStatus: number | null = null
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 3000)
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers,
        body,
        signal: controller.signal,
      })
      lastStatus = response.status
      if (response.ok) return
    } catch {
      // Try once more; delivery must never affect the visitor's submission.
    } finally {
      clearTimeout(timeoutId)
    }
  }
  const code = lastStatus === null ? 'network_error' : `http_${lastStatus}`
  console.error('Owner notification delivery failed.', code)
  await logNotificationFailure(supabaseUrl, serviceRoleKey, code)
}

export function scheduleOwnerNotification(
  supabaseUrl: string,
  serviceRoleKey: string,
  notification: OwnerNotification,
): void {
  const task = postWithRetry(
    `${supabaseUrl.replace(/\/$/, '')}/functions/v1/notify-owner`,
    {
      Authorization: `Bearer ${serviceRoleKey}`,
      apikey: serviceRoleKey,
      'Content-Type': 'application/json',
    },
    JSON.stringify(notification),
    supabaseUrl,
    serviceRoleKey,
  )
  const runtime = globalThis as typeof globalThis & EdgeRuntimeWithWaitUntil
  try {
    if (runtime.EdgeRuntime?.waitUntil) {
      runtime.EdgeRuntime.waitUntil(task)
      return
    }
  } catch {
    console.error('Background owner notification could not be scheduled.')
  }
  void task
}
