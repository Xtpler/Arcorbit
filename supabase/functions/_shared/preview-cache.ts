import { sanitizeText, type PreviewAnalysis, type PreviewFile } from './preview-files.ts'

export const PREVIEW_CACHE_TTL_MS = 24 * 60 * 60 * 1000

export interface CachedPreviewRow {
  id: string
  idea: string
  language: string
  title: string
  summary: string
  analysis: PreviewAnalysis
  files: PreviewFile[]
  change_summary: string
  ip_hash: string
  created_at: string
  expires_at: string
}

export interface CachedPreviewResult {
  id: string
  analysis: PreviewAnalysis
  files: PreviewFile[]
  changeSummary: string
  createdAt: string
  expiresAt: string
}

/** Normalize idea + locale into a stable cache key input. */
export function normalizePreviewCacheKey(idea: string, locale: string | undefined): string {
  const normalized = sanitizeText(idea, 600)
    .normalize('NFKC')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
  return `${normalized}|${locale === 'ar' || locale === 'en' ? locale : 'auto'}`
}

/** Deterministic UUID derived from SHA-256 of the normalized idea + locale. */
export async function previewCacheId(idea: string, locale: string | undefined): Promise<string> {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(normalizePreviewCacheKey(idea, locale)),
  )
  const bytes = new Uint8Array(digest).slice(0, 16)
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

export function cachedPreviewFromRow(row: CachedPreviewRow): CachedPreviewResult {
  return {
    id: row.id,
    analysis: row.analysis,
    files: row.files,
    changeSummary: row.change_summary ?? '',
    createdAt: row.created_at,
    expiresAt: row.expires_at,
  }
}

interface PreviewTableClient {
  from(table: string): {
    select(columns?: string): {
      eq(column: string, value: string): {
        gt(column: string, value: string): {
          maybeSingle(): Promise<{ data: unknown; error: unknown }>
        }
      }
    }
    upsert(
      row: Record<string, unknown>,
      options?: { onConflict?: string; ignoreDuplicates?: boolean },
    ): Promise<{ error: unknown }>
  }
}

/** Return a cached successful preview newer than 24h, or null. */
export async function findCachedPreview(
  client: PreviewTableClient,
  idea: string,
  locale: string | undefined,
  now = new Date(),
): Promise<CachedPreviewResult | null> {
  const id = await previewCacheId(idea, locale)
  const { data, error } = await client
    .from('preview_runs')
    .select('id, idea, language, title, summary, analysis, files, change_summary, ip_hash, created_at, expires_at')
    .eq('id', id)
    .gt('expires_at', now.toISOString())
    .maybeSingle()
  if (error || !data) return null
  const row = data as CachedPreviewRow
  if (!Array.isArray(row.files) || row.files.length === 0 || !row.analysis) return null
  return cachedPreviewFromRow(row)
}

/** Persist a successful preview in preview_runs for 24 hours. */
export async function saveCachedPreview(
  client: PreviewTableClient,
  {
    idea,
    locale,
    generated,
    ipHash,
    now = new Date(),
  }: {
    idea: string
    locale: string | undefined
    generated: {
      analysis: PreviewAnalysis
      files: PreviewFile[]
      changeSummary: string
    }
    ipHash: string
    now?: Date
  },
): Promise<CachedPreviewResult> {
  const id = await previewCacheId(idea, locale)
  const createdAt = now.toISOString()
  const expiresAt = new Date(now.getTime() + PREVIEW_CACHE_TTL_MS).toISOString()
  const row: CachedPreviewRow = {
    id,
    idea: sanitizeText(idea, 600),
    language: generated.analysis.language,
    title: generated.analysis.title.slice(0, 120),
    summary: generated.analysis.summary.slice(0, 2000),
    analysis: generated.analysis,
    files: generated.files,
    change_summary: generated.changeSummary.slice(0, 1000),
    ip_hash: ipHash,
    created_at: createdAt,
    expires_at: expiresAt,
  }
  await client.from('preview_runs').upsert(
    row as unknown as Record<string, unknown>,
    { onConflict: 'id', ignoreDuplicates: true },
  )
  return cachedPreviewFromRow(row)
}
