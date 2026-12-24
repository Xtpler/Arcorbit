import { supabase } from '@/lib/supabase/client'

const LOCAL_ERROR_LOG_KEY = 'arcorbit-error-log'
const REFERENCE_PATTERN = /^ERR-[A-F0-9]{6}$/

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

function safeReference(refCode: string): string {
  const candidate = refCode.trim().toUpperCase()
  return REFERENCE_PATTERN.test(candidate) ? candidate : createErrorReference()
}

function currentRoute(): string {
  if (typeof window === 'undefined') return '/'
  return window.location.pathname.slice(0, 200) || '/'
}

function currentUserAgent(): string {
  if (typeof navigator === 'undefined') return ''
  return navigator.userAgent.slice(0, 300)
}

async function insertErrorLog(
  route: string,
  message: string,
  refCode: string,
): Promise<void> {
  try {
    await supabase.from('error_logs').insert({
      route: (route || 'unknown').slice(0, 200),
      message: (message || 'unknown_error').slice(0, 300),
      ref_code: safeReference(refCode),
      user_agent: currentUserAgent(),
    })
  } catch {
    // Diagnostics must never interrupt the visitor experience.
  }
}

export async function logClientError(
  error: unknown,
  refCode: string,
): Promise<void> {
  const route = currentRoute()
  const summary = safeErrorSummary(error)
  const safeRef = safeReference(refCode)
  try {
    const raw = window.localStorage.getItem(LOCAL_ERROR_LOG_KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : []
    const previous = Array.isArray(parsed) ? parsed : []
    const entry: LocalErrorEntry = {
      refCode: safeRef,
      summary: summary.slice(0, 300),
      route,
      at: new Date().toISOString(),
    }
    window.localStorage.setItem(
      LOCAL_ERROR_LOG_KEY,
      JSON.stringify([entry, ...previous].slice(0, 25)),
    )
  } catch {
    // Storage may be unavailable; database logging still runs below.
  }
  await insertErrorLog(route, summary, safeRef)
}

export async function logServiceError(
  route: string,
  code: string,
  status?: number | null,
): Promise<void> {
  const statusPart = typeof status === 'number' && status > 0 ? `http_${status}:` : ''
  const codePart = code.trim().slice(0, 240) || 'unknown_error'
  await insertErrorLog(
    route || 'unknown',
    `${statusPart}${codePart}`,
    createErrorReference(),
  )
}
