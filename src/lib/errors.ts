const LOCAL_ERROR_LOG_KEY = 'arcorbit-error-log'

interface LocalErrorEntry {
  refCode: string
  summary: string
  route: string
  at: string
}

export function createErrorReference(): string {
  const suffix = typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID().replace(/-/g, '').slice(0, 6).toUpperCase()
    : Math.random().toString(16).slice(2, 8).toUpperCase()
  return `ERR-${suffix}`
}

export function safeErrorSummary(error: unknown): string {
  if (error instanceof Error && /^[A-Za-z]+Error$/.test(error.name)) {
    return `Application ${error.name}`
  }
  return 'Unexpected application error'
}

export async function logClientError(
  error: unknown,
  refCode: string,
): Promise<void> {
  try {
    const raw = window.localStorage.getItem(LOCAL_ERROR_LOG_KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : []
    const previous = Array.isArray(parsed) ? parsed : []
    const entry: LocalErrorEntry = {
      refCode: refCode.slice(0, 20),
      summary: safeErrorSummary(error).slice(0, 300),
      route: window.location.pathname.slice(0, 200),
      at: new Date().toISOString(),
    }
    window.localStorage.setItem(
      LOCAL_ERROR_LOG_KEY,
      JSON.stringify([entry, ...previous].slice(0, 25)),
    )
  } catch {
    // Diagnostics must never interrupt the visitor experience.
  }
}
