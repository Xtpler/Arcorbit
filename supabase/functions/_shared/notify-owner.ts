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

async function postWithRetry(
  url: string,
  headers: HeadersInit,
  body: string,
): Promise<void> {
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
      if (response.ok) return
    } catch {
      // Try once more; delivery must never affect the visitor's submission.
    } finally {
      clearTimeout(timeoutId)
    }
  }
  console.error('Owner notification delivery failed.')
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
