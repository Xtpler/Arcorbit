import type { IdeaCategoryId } from '@/lib/idea-templates'
import type { PublicPreview } from '@/lib/supabase/previews'

const STORAGE_KEY = 'arcorbit:idea-preview:v1'
const MAX_AGE_MS = 24 * 60 * 60 * 1000

export type PreviewSessionStatus = 'generating' | 'success' | 'error'
export type PreviewErrorKind =
  | 'provider_busy'
  | 'rate_limit'
  | 'timeout'
  | 'origin'
  | 'unauthorized'
  | 'generic'

export interface PreviewSessionData {
  idea: string
  category: Exclude<IdeaCategoryId, 'other'>
  status: PreviewSessionStatus
  preview: PublicPreview | null
  errorKind: PreviewErrorKind
  retryUntil: number
  startedAt: number
  savedAt: number
}

function isCategory(value: unknown): value is Exclude<IdeaCategoryId, 'other'> {
  return typeof value === 'string' && value.length > 0 && value !== 'other'
}

/** Restore the current preview session from this browser tab's sessionStorage. */
export function readPreviewSession(): PreviewSessionData | null {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<PreviewSessionData>
    if (
      typeof parsed.idea !== 'string' ||
      parsed.idea.trim().length === 0 ||
      parsed.idea.length > 600 ||
      !isCategory(parsed.category) ||
      (parsed.status !== 'generating' &&
        parsed.status !== 'success' &&
        parsed.status !== 'error') ||
      typeof parsed.savedAt !== 'number' ||
      Date.now() - parsed.savedAt > MAX_AGE_MS
    ) {
      window.sessionStorage.removeItem(STORAGE_KEY)
      return null
    }
    if (parsed.status === 'success' && !parsed.preview) return null
    return {
      idea: parsed.idea,
      category: parsed.category,
      status: parsed.status,
      preview: parsed.preview ?? null,
      errorKind: parsed.errorKind ?? 'generic',
      retryUntil: typeof parsed.retryUntil === 'number' ? parsed.retryUntil : 0,
      startedAt: typeof parsed.startedAt === 'number' ? parsed.startedAt : Date.now(),
      savedAt: parsed.savedAt,
    }
  } catch {
    try {
      window.sessionStorage.removeItem(STORAGE_KEY)
    } catch {
      // Storage may be unavailable in private browsing.
    }
    return null
  }
}

/** Persist the current preview session so refreshes and tab switches keep their state. */
export function savePreviewSession(
  data: Omit<PreviewSessionData, 'savedAt'> & { savedAt?: number },
): void {
  try {
    const row: PreviewSessionData = { ...data, savedAt: data.savedAt ?? Date.now() }
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(row))
  } catch {
    // Storage quota or private browsing must never break preview generation.
  }
}

/** Clear the persisted preview session (new idea, cancel, or reset). */
export function clearPreviewSession(): void {
  try {
    window.sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    // Storage may be unavailable in private browsing.
  }
}
