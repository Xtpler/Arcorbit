import { createClient } from 'npm:@supabase/supabase-js@2'
import { isAnonToken } from '../_shared/auth.ts'
import { scheduleOwnerNotification } from '../_shared/notify-owner.ts'
import {
  generatePreviewProject,
  type PreviewGenerationBase,
} from '../_shared/gemini-preview.ts'
import { resolveFallbackConfig } from '../_shared/preview-fallback.ts'
import {
  findCachedPreview,
  saveCachedPreview,
} from '../_shared/preview-cache.ts'
import {
  sanitizeText,
  type PreviewAnalysis,
  type PreviewFile,
} from '../_shared/preview-files.ts'
import { createZip } from '../_shared/preview-zip.ts'
import { logEdgeError } from '../_shared/edge-error-log.ts'

const corsHeaders = {
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Vary': 'Origin',
}

const MAX_BODY_LENGTH = 16_384
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

interface ProjectRecord {
  id: string
  client_id: string
  title: string
  description: string
  status: string
  approved_at: string | null
  approved_version_id: string | null
  created_at: string
  updated_at: string
}

interface VersionRecord {
  id: string
  project_id: string
  user_id: string
  version_number: number
  title: string
  summary: string
  analysis: PreviewAnalysis
  files: PreviewFile[]
  change_summary: string
  instruction: string | null
  rejection_feedback: string | null
  source_version_id: string | null
  status: 'pending' | 'approved' | 'rejected'
  created_at: string
  updated_at: string
}

function response(
  body: Record<string, unknown>,
  status: number,
  origin: string | null,
): Response {
  const headers = new Headers(corsHeaders)
  headers.set('Content-Type', 'application/json')
  headers.set('Cache-Control', 'no-store')
  if (origin) headers.set('Access-Control-Allow-Origin', origin)
  return new Response(JSON.stringify(body), { status, headers })
}

function fail(message: string, code: string, status: number, origin: string | null): Response {
  return response({ error: message, code }, status, origin)
}

function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value)
}

function parseLimit(value: string | undefined, fallback: number, max: number): number {
  const parsed = Number.parseInt(value ?? '', 10)
  return Number.isFinite(parsed) && parsed >= 1 ? Math.min(parsed, max) : fallback
}

function fieldText(record: Record<string, unknown>, key: string, maxLength: number): string | null {
  const value = record[key]
  if (value === undefined || value === null) return ''
  if (typeof value !== 'string') return null
  return sanitizeText(value, maxLength)
}

function sourceIp(request: Request): string {
  return (
    request.headers.get('cf-connecting-ip') ??
    request.headers.get('x-real-ip') ??
    request.headers.get('x-forwarded-for')?.split(',').pop()?.trim() ??
    ''
  )
}

async function hashIp(ip: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ip))
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

function globalRateKey(now = new Date()): string {
  return `preview-global:${now.toISOString().slice(0, 10)}`
}

function activeWindowCount(
  row: Record<string, unknown> | null,
  startedKey: string,
  countKey: string,
  windowMs: number,
  nowMs: number,
): number {
  if (!row) return 0
  const started = Date.parse(String(row[startedKey] ?? ''))
  if (!Number.isFinite(started) || nowMs - started >= windowMs) return 0
  const count = Number(row[countKey] ?? 0)
  return Number.isFinite(count) && count > 0 ? Math.floor(count) : 0
}

interface RateLimitQuota {
  allowed: boolean
  reason: string | null
  remaining: number
  hourlyRemaining: number
  dailyRemaining: number
  globalRemaining: number
}

function buildQuota(
  hourlyUsed: number,
  dailyUsed: number,
  globalUsed: number,
  hourLimit: number,
  dayLimit: number,
  globalLimit: number,
): RateLimitQuota {
  const hourlyRemaining = Math.max(hourLimit - hourlyUsed, 0)
  const dailyRemaining = Math.max(dayLimit - dailyUsed, 0)
  const globalRemaining = Math.max(globalLimit - globalUsed, 0)
  const remaining = Math.min(hourlyRemaining, dailyRemaining, globalRemaining)
  let reason: string | null = null
  if (dailyRemaining === 0) reason = 'day'
  else if (hourlyRemaining === 0) reason = 'hour'
  else if (globalRemaining === 0) reason = 'global'
  return {
    allowed: reason === null,
    reason,
    remaining,
    hourlyRemaining,
    dailyRemaining,
    globalRemaining,
  }
}

function normalizeQuota(data: unknown): RateLimitQuota | null {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return null
  const record = data as Record<string, unknown>
  const number = (value: unknown) => {
    const parsed = Number(value)
    return Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : 0
  }
  const reason = typeof record.reason === 'string' && record.reason ? record.reason : null
  const allowed = record.allowed === true
  return {
    allowed,
    reason: allowed ? null : (reason ?? 'limit'),
    remaining: number(record.remaining),
    hourlyRemaining: number(record.hourlyRemaining),
    dailyRemaining: number(record.dailyRemaining),
    globalRemaining: number(record.globalRemaining),
  }
}

async function verifyTurnstile(
  token: string,
  secret: string,
  remoteIp: string,
): Promise<boolean> {
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), 10_000)
  try {
    const verification = await fetch(
      'https://challenges.cloudflare.com/turnstile/v0/siteverify',
      {
        method: 'POST',
        body: new URLSearchParams({
          secret,
          response: token,
          remoteip: remoteIp,
        }),
        signal: controller.signal,
      },
    )
    if (!verification.ok) return false
    const result = await verification.json() as { success?: boolean }
    return result.success === true
  } catch {
    return false
  } finally {
    clearTimeout(timeoutId)
  }
}

async function logErrorCode(
  serviceClient: ReturnType<typeof createClient>,
  route: string,
  code: string,
  userAgent: string,
): Promise<void> {
  try {
    const refCode = `ERR-${crypto.randomUUID().replace(/-/g, '').slice(0, 6).toUpperCase()}`
    await serviceClient.from('error_logs').insert({
      route: sanitizeText(route, 200) || 'project-builder',
      message: sanitizeText(code, 300) || 'unknown_error',
      ref_code: refCode,
      user_agent: sanitizeText(userAgent, 300),
    })
  } catch {
    // Error logging must never block or break the response.
  }
}

function remainingToday(quota: RateLimitQuota): number {
  return Math.min(quota.dailyRemaining, quota.globalRemaining)
}

function failWithQuota(
  message: string,
  code: string,
  status: number,
  origin: string | null,
  quota: RateLimitQuota,
): Response {
  return response(
    {
      error: message,
      code,
      remaining: quota.remaining,
      remainingToday: remainingToday(quota),
      hourlyRemaining: quota.hourlyRemaining,
      dailyRemaining: quota.dailyRemaining,
    },
    status,
    origin,
  )
}

interface QuotaReadResult {
  ok: boolean
  quota: RateLimitQuota | null
  errorCode: string | null
}

async function readQuota(
  serviceClient: ReturnType<typeof createClient>,
  ipHash: string,
  hourLimit: number,
  dayLimit: number,
  globalCap: number,
): Promise<QuotaReadResult> {
  const { data, error } = await serviceClient
    .from('project_request_rate_limits')
    .select('ip_hash, window_started_at, request_count, day_started_at, day_count')
    .in('ip_hash', [ipHash, globalRateKey()])
  if (error) return { ok: false, quota: null, errorCode: error.code ?? 'unknown' }
  const rows = (data ?? []) as Array<Record<string, unknown>>
  const ipRow = rows.find((row) => row.ip_hash === ipHash) ?? null
  const globalRow = rows.find((row) => row.ip_hash === globalRateKey()) ?? null
  const nowMs = Date.now()
  const hourlyUsed = activeWindowCount(ipRow, 'window_started_at', 'request_count', 3_600_000, nowMs)
  const dailyUsed = activeWindowCount(ipRow, 'day_started_at', 'day_count', 86_400_000, nowMs)
  const globalUsed = activeWindowCount(globalRow, 'day_started_at', 'day_count', 86_400_000, nowMs)
  return {
    ok: true,
    quota: buildQuota(hourlyUsed, dailyUsed, globalUsed, hourLimit, dayLimit, globalCap),
    errorCode: null,
  }
}

async function loadOwnedProject(
  serviceClient: ReturnType<typeof createClient>,
  projectId: string,
  userId: string,
): Promise<ProjectRecord | null> {
  const { data, error } = await serviceClient
    .from('projects')
    .select('id, client_id, title, description, status, approved_at, approved_version_id, created_at, updated_at')
    .eq('id', projectId)
    .maybeSingle()
  if (error) throw error
  const project = data as ProjectRecord | null
  if (!project || project.client_id !== userId) return null
  return project
}

async function loadVersion(
  serviceClient: ReturnType<typeof createClient>,
  versionId: string,
  projectId: string,
): Promise<VersionRecord | null> {
  const { data, error } = await serviceClient
    .from('project_preview_versions')
    .select('*')
    .eq('id', versionId)
    .eq('project_id', projectId)
    .maybeSingle()
  if (error) throw error
  return (data as VersionRecord | null) ?? null
}

async function loadLatestVersion(
  serviceClient: ReturnType<typeof createClient>,
  projectId: string,
): Promise<VersionRecord | null> {
  const { data, error } = await serviceClient
    .from('project_preview_versions')
    .select('*')
    .eq('project_id', projectId)
    .order('version_number', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) throw error
  return (data as VersionRecord | null) ?? null
}

async function insertNextVersion(
  serviceClient: ReturnType<typeof createClient>,
  payload: Record<string, unknown>,
  projectId: string,
): Promise<VersionRecord> {
  let lastError: unknown = null
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const { data: latest, error: latestError } = await serviceClient
      .from('project_preview_versions')
      .select('version_number')
      .eq('project_id', projectId)
      .order('version_number', { ascending: false })
      .limit(1)
      .maybeSingle()
    if (latestError) throw latestError
    const nextNumber = ((latest as { version_number?: number } | null)?.version_number ?? 0) + 1
    const { data, error } = await serviceClient
      .from('project_preview_versions')
      .insert({ ...payload, project_id: projectId, version_number: nextNumber })
      .select('*')
      .single()
    if (!error && data) {
      return data as VersionRecord
    }
    lastError = error
    if ((error as { code?: string } | null)?.code !== '23505') {
      throw error ?? new Error('Could not save the preview version.')
    }
  }
  throw lastError ?? new Error('Could not save the preview version.')
}

async function touchProject(
  serviceClient: ReturnType<typeof createClient>,
  project: ProjectRecord,
): Promise<ProjectRecord> {
  const { data, error } = await serviceClient
    .from('projects')
    .update({ updated_at: new Date().toISOString() })
    .eq('id', project.id)
    .select('id, client_id, title, description, status, approved_at, approved_version_id, created_at, updated_at')
    .single()
  if (error) {
    console.error('[project-builder] Could not update project timestamp:', error.code)
    return project
  }
  return data as ProjectRecord
}

Deno.serve(async (request) => {
  const origin = request.headers.get('origin')
  const configuredOrigins = Deno.env.get('ALLOWED_ORIGINS')
    ?.split(',')
    .map((item) => item.trim())
    .filter(Boolean) ?? []
  if (!configuredOrigins.length) {
    console.error('[project-builder] ALLOWED_ORIGINS is missing.')
    await logEdgeError('project-builder', 'unavailable:allowed_origins_missing', request.headers.get('user-agent') ?? '')
    return fail('Request service is unavailable.', 'unavailable', 503, null)
  }
  if (origin && !configuredOrigins.includes(origin)) {
    await logEdgeError('project-builder', 'origin_not_allowed', request.headers.get('user-agent') ?? '')
    return fail('Origin is not allowed.', 'origin_not_allowed', 403, null)
  }
  const allowedOrigin = origin && configuredOrigins.includes(origin) ? origin : null
  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        ...corsHeaders,
        ...(allowedOrigin ? { 'Access-Control-Allow-Origin': allowedOrigin } : {}),
      },
    })
  }
  if (request.method !== 'POST') {
    return fail('Method not allowed.', 'invalid_input', 405, allowedOrigin)
  }

  const declaredLength = Number(request.headers.get('content-length') ?? 0)
  if (declaredLength > MAX_BODY_LENGTH) {
    return fail('Request is too large.', 'invalid_input', 413, allowedOrigin)
  }
  let rawBody = ''
  try {
    rawBody = await request.text()
  } catch {
    return fail('Invalid request.', 'invalid_input', 400, allowedOrigin)
  }
  if (rawBody.length > MAX_BODY_LENGTH) {
    return fail('Request is too large.', 'invalid_input', 413, allowedOrigin)
  }
  let payload: unknown
  try {
    payload = JSON.parse(rawBody)
  } catch {
    return fail('Invalid request.', 'invalid_input', 400, allowedOrigin)
  }
  if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) {
    return fail('Invalid request.', 'invalid_input', 400, allowedOrigin)
  }
  const record = payload as Record<string, unknown>

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    console.error('[project-builder] Required Edge Function secrets are missing.')
    await logEdgeError('project-builder', 'unavailable:secrets_missing', request.headers.get('user-agent') ?? '')
    return fail('Preview generation is unavailable.', 'unavailable', 503, allowedOrigin)
  }
  const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const userAgent = request.headers.get('user-agent') ?? ''
  const action = typeof record.action === 'string' ? record.action : ''
  if (!['preview', 'quota', 'generate', 'revert', 'approve', 'reject'].includes(action)) {
    return fail('Invalid request fields.', 'invalid_input', 400, allowedOrigin)
  }

  const hourLimit = parseLimit(Deno.env.get('PREVIEW_HOUR_LIMIT'), 12, 1000)
  const dayLimit = parseLimit(Deno.env.get('PREVIEW_DAY_LIMIT'), 40, 10_000)
  const globalCap = parseLimit(Deno.env.get('PREVIEW_DAILY_CAP'), 100, 100_000)

  if (action === 'quota') {
    const ip = sourceIp(request)
    if (!ip) {
      return fail('Preview generation is temporarily unavailable.', 'unavailable', 503, allowedOrigin)
    }
    const ipHash = await hashIp(ip)
    const quotaResult = await readQuota(serviceClient, ipHash, hourLimit, dayLimit, globalCap)
    if (!quotaResult.ok || !quotaResult.quota) {
      const pgCode = quotaResult.errorCode ?? 'unknown'
      console.error('[project-builder] Preview quota read failed.', pgCode)
      await logErrorCode(serviceClient, 'project-builder', `quota_read_failed:${pgCode}`, userAgent)
      return fail('Preview generation is temporarily unavailable.', 'unavailable', 503, allowedOrigin)
    }
    const quota = quotaResult.quota
    return response(
      {
        remaining: quota.remaining,
        remainingToday: remainingToday(quota),
        hourlyRemaining: quota.hourlyRemaining,
        dailyRemaining: quota.dailyRemaining,
        allowed: quota.allowed,
      },
      200,
      allowedOrigin,
    )
  }

  if (action === 'preview') {
    const geminiApiKey = Deno.env.get('GEMINI_API_KEY')
    const fallback = resolveFallbackConfig(Deno.env)
    const turnstileSecret = Deno.env.get('TURNSTILE_SECRET_KEY')
    if (!geminiApiKey || !turnstileSecret) {
      console.error('[project-builder] Preview service secrets are missing.')
      await logErrorCode(serviceClient, 'project-builder', 'service_not_configured', userAgent)
      return fail('The preview service is temporarily unavailable. Please try again.', 'provider_busy', 503, allowedOrigin)
    }
    const ideaValue = record.idea
    if (typeof ideaValue !== 'string') {
      return fail('Describe your idea before creating a preview.', 'invalid_input', 400, allowedOrigin)
    }
    const localeValue = record.locale
    if (localeValue !== undefined && localeValue !== null && localeValue !== 'ar' && localeValue !== 'en') {
      return fail('Invalid request fields.', 'invalid_input', 400, allowedOrigin)
    }
    const locale = localeValue === 'ar' || localeValue === 'en' ? localeValue : undefined
    const idea = sanitizeText(ideaValue, 2000)
    if (!idea || Array.from(idea).length > 600) {
      return fail('Describe your idea before creating a preview.', 'invalid_input', 400, allowedOrigin)
    }
    const turnstileToken = typeof record.turnstileToken === 'string' ? record.turnstileToken : ''
    if (!turnstileToken || turnstileToken.length > 4096) {
      return fail('Please complete verification and try again.', 'turnstile_failed', 400, allowedOrigin)
    }
    const ip = sourceIp(request)
    if (!ip) {
      return fail('The preview service is temporarily unavailable. Please try again.', 'unavailable', 503, allowedOrigin)
    }
    const verified = await verifyTurnstile(turnstileToken, turnstileSecret, ip)
    if (!verified) {
      await logErrorCode(serviceClient, 'project-builder', 'turnstile_failed', userAgent)
      return fail('Please complete verification and try again.', 'turnstile_failed', 400, allowedOrigin)
    }
    const ipHash = await hashIp(ip)

    const cached = await findCachedPreview(serviceClient, idea, locale)
    if (cached) {
      const quotaResult = await readQuota(serviceClient, ipHash, hourLimit, dayLimit, globalCap)
      if (!quotaResult.ok || !quotaResult.quota) {
        await logErrorCode(serviceClient, 'project-builder', 'unavailable', userAgent)
        return fail('The preview service is temporarily unavailable. Please try again.', 'unavailable', 503, allowedOrigin)
      }
      const quota = quotaResult.quota
      return response(
        {
          preview: cached,
          cached: true,
          remaining: quota.remaining,
          remainingToday: remainingToday(quota),
          hourlyRemaining: quota.hourlyRemaining,
        },
        200,
        allowedOrigin,
      )
    }

    const { data: rateData, error: rateError } = await serviceClient.rpc(
      'consume_preview_rate_limit',
      {
        _ip_hash: ipHash,
        _hour_limit: hourLimit,
        _day_limit: dayLimit,
        _global_key: globalRateKey(),
        _global_limit: globalCap,
      },
    )
    if (rateError) {
      console.error('[project-builder] Preview rate limit failed:', rateError.code ?? 'unknown')
      await logErrorCode(serviceClient, 'project-builder', 'rate_limit_unavailable', userAgent)
      return fail('The preview service is temporarily unavailable. Please try again.', 'unavailable', 503, allowedOrigin)
    }
    const quota = normalizeQuota(rateData)
    if (!quota) {
      await logErrorCode(serviceClient, 'project-builder', 'rate_limit_invalid', userAgent)
      return fail('The preview service is temporarily unavailable. Please try again.', 'unavailable', 503, allowedOrigin)
    }
    if (!quota.allowed) {
      await logErrorCode(serviceClient, 'project-builder', `rate_limited:${quota.reason ?? 'limit'}`, userAgent)
      return failWithQuota(
        'Preview generation limit reached. Please try again later.',
        'rate_limited',
        429,
        allowedOrigin,
        quota,
      )
    }

    const outcome = await generatePreviewProject({
      apiKey: geminiApiKey,
      model: Deno.env.get('GEMINI_MODEL'),
      fallbackModels: Deno.env.get('GEMINI_MODEL_FALLBACKS'),
      fallbackProvider: fallback?.provider,
      fallbackApiKey: fallback?.apiKey,
      fallbackModel: fallback?.model,
      idea,
      locale,
    })
    if (!outcome.ok) {
      console.warn('[project-builder] generation', {
        code: outcome.kind,
        model: outcome.model,
        attempt: outcome.attempt,
      })
      await logErrorCode(serviceClient, 'project-builder', outcome.kind, userAgent)
      if (outcome.kind === 'rate_limited') {
        return failWithQuota('The preview service is busy. Please try again shortly.', 'rate_limited', 429, allowedOrigin, quota)
      }
      if (outcome.kind === 'timeout') {
        return failWithQuota('Preview generation timed out. Please try again.', 'timeout', 504, allowedOrigin, quota)
      }
      if (outcome.kind === 'invalid_output') {
        return failWithQuota('The generated preview could not be validated. Please try again.', 'invalid_output', 502, allowedOrigin, quota)
      }
      return failWithQuota('The preview service is busy. Please try again shortly.', 'provider_busy', 503, allowedOrigin, quota)
    }

    const generated = outcome.value
    let saved = await saveCachedPreview(serviceClient, {
      idea,
      locale,
      generated,
      ipHash,
    }).catch(() => null)
    if (!saved) {
      console.warn('[project-builder] preview cache', { code: 'save_failed' })
      saved = await findCachedPreview(serviceClient, idea, locale).catch(() => null)
    }
    if (!saved) {
      await logErrorCode(serviceClient, 'project-builder', 'unavailable', userAgent)
      return failWithQuota('The preview service is temporarily unavailable. Please try again.', 'unavailable', 503, allowedOrigin, quota)
    }
    const previewId = saved.id

    try {
      scheduleOwnerNotification(supabaseUrl, serviceRoleKey, {
        reference: `PREVIEW-${previewId.slice(0, 8).toUpperCase()}`,
        projectType: 'Interactive preview',
        summary: `Interactive preview generated (${generated.analysis.language})`,
      })
    } catch {
      console.warn('[project-builder] Preview notification skipped.')
    }

    return response(
      {
        preview: {
          id: previewId,
          analysis: generated.analysis,
          files: generated.files,
          changeSummary: generated.changeSummary,
          createdAt: saved.createdAt,
          expiresAt: saved.expiresAt,
        },
        remaining: quota.remaining,
        remainingToday: remainingToday(quota),
        hourlyRemaining: quota.hourlyRemaining,
      },
      200,
      allowedOrigin,
    )
  }

  const geminiApiKey = Deno.env.get('GEMINI_API_KEY')
  const fallback = resolveFallbackConfig(Deno.env)

  const authorization = request.headers.get('authorization') ?? ''
  const bearerToken = authorization.replace(/^Bearer\s+/i, '').trim()
  if (!bearerToken || isAnonToken(bearerToken, anonKey)) {
    return fail('Please sign in to build a preview.', 'unauthorized', 401, allowedOrigin)
  }
  const userClient = createClient(supabaseUrl, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  let userId = ''
  try {
    const { data, error } = await userClient.auth.getUser(bearerToken)
    if (error || !data.user) {
      return fail('Please sign in again to continue.', 'unauthorized', 401, allowedOrigin)
    }
    userId = data.user.id
  } catch {
    return fail('Please sign in again to continue.', 'unauthorized', 401, allowedOrigin)
  }

  const projectIdValue = fieldText(record, 'projectId', 64)
  const versionIdValue = fieldText(record, 'versionId', 64)
  const baseVersionIdValue = fieldText(record, 'baseVersionId', 64)
  if (projectIdValue === null || versionIdValue === null || baseVersionIdValue === null) {
    return fail('Invalid request fields.', 'invalid_input', 400, allowedOrigin)
  }
  if (projectIdValue && !isUuid(projectIdValue)) {
    return fail('Invalid request fields.', 'invalid_input', 400, allowedOrigin)
  }
  if ((versionIdValue && !isUuid(versionIdValue)) || (baseVersionIdValue && !isUuid(baseVersionIdValue))) {
    return fail('Invalid request fields.', 'invalid_input', 400, allowedOrigin)
  }

  try {
    if (action === 'generate') {
      if (!geminiApiKey) {
        await logErrorCode(serviceClient, 'project-builder', 'service_not_configured', userAgent)
        return fail('The preview service is temporarily unavailable. Please try again.', 'provider_busy', 503, allowedOrigin)
      }
      const idea = fieldText(record, 'idea', 600)
      const instruction = fieldText(record, 'instruction', 600)
      if (idea === null || instruction === null) {
        return fail('Invalid request fields.', 'invalid_input', 400, allowedOrigin)
      }
      const localeValue = record.locale
      if (localeValue !== undefined && localeValue !== null && localeValue !== 'ar' && localeValue !== 'en') {
        return fail('Invalid request fields.', 'invalid_input', 400, allowedOrigin)
      }
      const locale = localeValue === 'ar' || localeValue === 'en' ? localeValue : undefined

      let project: ProjectRecord | null = null
      let base: VersionRecord | null = null
      if (projectIdValue) {
        project = await loadOwnedProject(serviceClient, projectIdValue, userId)
        if (!project) {
          return fail('Project not found.', 'not_found', 404, allowedOrigin)
        }
        if (baseVersionIdValue) {
          base = await loadVersion(serviceClient, baseVersionIdValue, project.id)
          if (!base) {
            return fail('Preview version not found.', 'not_found', 404, allowedOrigin)
          }
        } else {
          base = await loadLatestVersion(serviceClient, project.id)
        }
        if (base && instruction.trim().length < 2) {
          return fail('Describe the change you want before generating a new version.', 'invalid_input', 400, allowedOrigin)
        }
      } else if (idea.trim().length < 1) {
        return fail('Describe your idea before creating a preview.', 'invalid_input', 400, allowedOrigin)
      }

      const { data: allowed, error: limitError } = await serviceClient.rpc(
        'consume_preview_generation_limit',
        { _user_id: userId, _hour_limit: hourLimit, _day_limit: dayLimit },
      )
      if (limitError) {
        console.error('[project-builder] Usage limit check failed:', limitError.code)
        return fail('Preview generation is temporarily unavailable.', 'unavailable', 503, allowedOrigin)
      }
      if (!allowed) {
        return fail('Preview generation limit reached. Please try again later.', 'rate_limited', 429, allowedOrigin)
      }

      const generationBase: PreviewGenerationBase | null = base
        ? {
            versionNumber: base.version_number,
            title: base.title,
            summary: base.summary,
            analysis: base.analysis,
            files: base.files,
          }
        : null
      const projectContext = project
        ? (idea.trim() || project.description || project.title)
        : idea.trim()
      const outcome = await generatePreviewProject({
        apiKey: geminiApiKey,
        model: Deno.env.get('GEMINI_MODEL'),
        fallbackModels: Deno.env.get('GEMINI_MODEL_FALLBACKS'),
        fallbackProvider: fallback?.provider,
        fallbackApiKey: fallback?.apiKey,
        fallbackModel: fallback?.model,
        idea: projectContext,
        locale,
        instruction: instruction.trim() || undefined,
        base: generationBase,
      })
      if (!outcome.ok) {
        console.warn('[project-builder] generation', {
          code: outcome.kind,
          model: outcome.model,
          attempt: outcome.attempt,
        })
        await logErrorCode(serviceClient, 'project-builder', outcome.kind, userAgent)
        if (outcome.kind === 'rate_limited') {
          return fail('The preview service is busy. Please try again shortly.', 'rate_limited', 429, allowedOrigin)
        }
        if (outcome.kind === 'timeout') {
          return fail('Preview generation timed out. Please try again.', 'timeout', 504, allowedOrigin)
        }
        if (outcome.kind === 'invalid_output') {
          return fail('The generated preview could not be validated. Please try again.', 'invalid_output', 502, allowedOrigin)
        }
        return fail('The preview service is busy. Please try again shortly.', 'provider_busy', 503, allowedOrigin)
      }

      const generated = outcome.value
      let createdProject = false
      if (!project) {
        const title = generated.analysis.title.slice(0, 120) || idea.trim().slice(0, 120)
        const { data: insertedProject, error: projectError } = await serviceClient
          .from('projects')
          .insert({
            client_id: userId,
            title,
            description: idea.trim().slice(0, 2000),
            status: 'planning',
          })
          .select('id, client_id, title, description, status, approved_at, approved_version_id, created_at, updated_at')
          .single()
        if (projectError || !insertedProject) {
          console.error('[project-builder] Project insert failed:', projectError?.code)
          return fail('The project could not be saved.', 'unavailable', 503, allowedOrigin)
        }
        project = insertedProject as ProjectRecord
        createdProject = true
      }

      let version: VersionRecord
      try {
        version = await insertNextVersion(
          serviceClient,
          {
            user_id: userId,
            title: generated.analysis.title.slice(0, 120),
            summary: generated.analysis.summary.slice(0, 2000),
            analysis: generated.analysis,
            files: generated.files,
            change_summary: generated.changeSummary.slice(0, 1000),
            instruction: instruction.trim() || null,
            source_version_id: base?.id ?? null,
            status: 'pending',
          },
          project.id,
        )
      } catch (error) {
        console.error('[project-builder] Version insert failed:', error instanceof Error ? error.name : 'unknown')
        if (createdProject) {
          await serviceClient.from('projects').delete().eq('id', project.id)
        }
        return fail('The preview version could not be saved.', 'unavailable', 503, allowedOrigin)
      }

      const updatedProject = await touchProject(serviceClient, project)
      return response({ project: updatedProject, version }, 200, allowedOrigin)
    }

    if (action === 'revert') {
      if (!projectIdValue || !versionIdValue) {
        return fail('Invalid request fields.', 'invalid_input', 400, allowedOrigin)
      }
      const project = await loadOwnedProject(serviceClient, projectIdValue, userId)
      if (!project) return fail('Project not found.', 'not_found', 404, allowedOrigin)
      const source = await loadVersion(serviceClient, versionIdValue, project.id)
      if (!source) return fail('Preview version not found.', 'not_found', 404, allowedOrigin)

      const version = await insertNextVersion(
        serviceClient,
        {
          user_id: userId,
          title: source.title,
          summary: source.summary,
          analysis: source.analysis,
          files: source.files,
          change_summary: `Restored from v${source.version_number}`.slice(0, 1000),
          instruction: null,
          source_version_id: source.id,
          status: 'pending',
        },
        project.id,
      )
      const updatedProject = await touchProject(serviceClient, project)
      return response({ project: updatedProject, version }, 200, allowedOrigin)
    }

    if (action === 'reject') {
      if (!projectIdValue || !versionIdValue) {
        return fail('Invalid request fields.', 'invalid_input', 400, allowedOrigin)
      }
      const feedback = fieldText(record, 'feedback', 600)
      if (feedback === null) return fail('Invalid request fields.', 'invalid_input', 400, allowedOrigin)
      const project = await loadOwnedProject(serviceClient, projectIdValue, userId)
      if (!project) return fail('Project not found.', 'not_found', 404, allowedOrigin)
      const version = await loadVersion(serviceClient, versionIdValue, project.id)
      if (!version) return fail('Preview version not found.', 'not_found', 404, allowedOrigin)
      if (version.status === 'approved' || project.approved_version_id === version.id) {
        return fail('Approved versions cannot be rejected. Restore or edit to create a new version.', 'version_locked', 409, allowedOrigin)
      }
      const nowIso = new Date().toISOString()
      const { data: updatedVersion, error: versionError } = await serviceClient
        .from('project_preview_versions')
        .update({
          status: 'rejected',
          rejection_feedback: feedback.trim() || null,
          updated_at: nowIso,
        })
        .eq('id', version.id)
        .eq('project_id', project.id)
        .select('*')
        .single()
      if (versionError || !updatedVersion) {
        console.error('[project-builder] Version reject failed:', versionError?.code)
        return fail('The design could not be rejected.', 'unavailable', 503, allowedOrigin)
      }
      const updatedProject = await touchProject(serviceClient, project)
      return response({ project: updatedProject, version: updatedVersion }, 200, allowedOrigin)
    }

    if (action === 'approve') {
      if (!projectIdValue || !versionIdValue) {
        return fail('Invalid request fields.', 'invalid_input', 400, allowedOrigin)
      }
      const project = await loadOwnedProject(serviceClient, projectIdValue, userId)
      if (!project) return fail('Project not found.', 'not_found', 404, allowedOrigin)
      const version = await loadVersion(serviceClient, versionIdValue, project.id)
      if (!version) return fail('Preview version not found.', 'not_found', 404, allowedOrigin)
      if (version.status === 'rejected') {
        return fail('Rejected versions cannot be approved. Update or restore a version first.', 'version_locked', 409, allowedOrigin)
      }
      if (project.approved_version_id === version.id && version.status === 'approved') {
        return response({ project, version, alreadyApproved: true }, 200, allowedOrigin)
      }

      const nowIso = new Date().toISOString()
      const manifest = JSON.stringify(
        {
          brand: 'Arcorbit',
          projectId: project.id,
          title: version.title,
          summary: version.summary,
          analysis: version.analysis,
          versionNumber: version.version_number,
          instruction: version.instruction,
          changeSummary: version.change_summary,
          approvedAt: nowIso,
        },
        null,
        2,
      )
      const zipBytes = createZip([
        ...version.files.map((file) => ({ path: file.path, content: file.content })),
        { path: 'project.json', content: manifest },
      ])
      const storagePath = `${userId}/${project.id}/preview-v${version.version_number}-${crypto.randomUUID().slice(0, 8)}.zip`
      const fileName = `project-preview-v${version.version_number}.zip`

      const { error: uploadError } = await serviceClient.storage
        .from('project-files')
        .upload(storagePath, zipBytes, { contentType: 'application/zip', upsert: false })
      if (uploadError) {
        console.error('[project-builder] Approved files upload failed:', uploadError.message)
        return fail('The approved project files could not be saved.', 'unavailable', 503, allowedOrigin)
      }

      const { data: fileRow, error: fileError } = await serviceClient
        .from('project_files')
        .insert({
          project_id: project.id,
          user_id: userId,
          storage_path: storagePath,
          file_name: fileName,
        })
        .select('*')
        .single()
      if (fileError || !fileRow) {
        await serviceClient.storage.from('project-files').remove([storagePath])
        console.error('[project-builder] Approved file metadata insert failed:', fileError?.code)
        return fail('The approved project files could not be saved.', 'unavailable', 503, allowedOrigin)
      }

      const { data: updatedVersion, error: versionError } = await serviceClient
        .from('project_preview_versions')
        .update({ status: 'approved', updated_at: nowIso })
        .eq('id', version.id)
        .eq('project_id', project.id)
        .select('*')
        .single()
      if (versionError || !updatedVersion) {
        await serviceClient.from('project_files').delete().eq('id', fileRow.id)
        await serviceClient.storage.from('project-files').remove([storagePath])
        console.error('[project-builder] Version approval update failed:', versionError?.code)
        return fail('The version could not be approved.', 'unavailable', 503, allowedOrigin)
      }

      const { data: updatedProject, error: projectError } = await serviceClient
        .from('projects')
        .update({
          status: 'in_progress',
          approved_version_id: version.id,
          approved_at: nowIso,
          updated_at: nowIso,
        })
        .eq('id', project.id)
        .eq('client_id', userId)
        .select('id, client_id, title, description, status, approved_at, approved_version_id, created_at, updated_at')
        .single()
      if (projectError || !updatedProject) {
        await serviceClient
          .from('project_preview_versions')
          .update({ status: version.status, updated_at: version.updated_at })
          .eq('id', version.id)
        await serviceClient.from('project_files').delete().eq('id', fileRow.id)
        await serviceClient.storage.from('project-files').remove([storagePath])
        console.error('[project-builder] Project approval update failed:', projectError?.code)
        return fail('The project could not be approved.', 'unavailable', 503, allowedOrigin)
      }

      scheduleOwnerNotification(supabaseUrl, serviceRoleKey, {
        reference: `PROJECT-${project.id.slice(0, 8).toUpperCase()}`,
        projectType: 'Approved project preview',
        summary: `${version.title} - approved preview v${version.version_number}`,
      })

      return response(
        { project: updatedProject, version: updatedVersion, file: fileRow },
        200,
        allowedOrigin,
      )
    }

    return fail('Invalid request fields.', 'invalid_input', 400, allowedOrigin)
  } catch (error) {
    const name = error instanceof Error ? error.name : 'unknown'
    console.error('[project-builder] Unexpected failure:', name)
    await logErrorCode(serviceClient, 'project-builder', 'unexpected_failure', userAgent)
    return fail('The preview service is temporarily unavailable.', 'unavailable', 503, allowedOrigin)
  }
})
