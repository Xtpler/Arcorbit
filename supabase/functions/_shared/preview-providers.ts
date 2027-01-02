/** Free-tier preview providers. Keys and model overrides come only from Edge Function secrets. */

export type PreviewProviderName = 'gemini' | 'groq' | 'openrouter'
export type SafeErrorCode = 'provider_busy' | 'rate_limited' | 'timeout'

export interface EnvLike {
  get(name: string): string | undefined
}

export interface PreviewProviderConfig {
  provider: PreviewProviderName
  apiKey: string
  /** Optional explicit model id from GEMINI_MODEL / GROQ_MODEL / OPENROUTER_MODEL. */
  model?: string
}

export type ProviderCallOutcome =
  | { ok: true; text: string }
  | {
      ok: false
      kind: 'provider_busy' | 'rate_limited' | 'timeout' | 'model_not_found' | 'invalid_output'
    }

export const DEFAULT_PROVIDER_ORDER = 'gemini,groq,openrouter'

const PROVIDER_NAMES: PreviewProviderName[] = ['gemini', 'groq', 'openrouter']
const KEY_SECRETS: Record<PreviewProviderName, string> = {
  gemini: 'GEMINI_API_KEY',
  groq: 'GROQ_API_KEY',
  openrouter: 'OPENROUTER_API_KEY',
}
const MODEL_SECRETS: Record<PreviewProviderName, string> = {
  gemini: 'GEMINI_MODEL',
  groq: 'GROQ_MODEL',
  openrouter: 'OPENROUTER_MODEL',
}

const DISCOVERY_TIMEOUT_MS = 4_000
const REQUEST_TIMEOUT_MS = 25_000
const GEMINI_MODEL_PATTERN = /^[a-z0-9][a-z0-9._:-]*$/i
const OPENAI_MODEL_PATTERN = /^[a-z0-9][a-z0-9._:/-]*$/i
const ORIGIN = 'https://arcorbit.dev'

export function isPreviewProviderName(value: string): value is PreviewProviderName {
  return (PROVIDER_NAMES as string[]).includes(value)
}

function normalizeModel(value: string | undefined, provider: PreviewProviderName): string {
  if (!value) return ''
  let cleaned = value.trim().slice(0, 120)
  if (provider === 'gemini') cleaned = cleaned.replace(/^models\//, '')
  const pattern = provider === 'gemini' ? GEMINI_MODEL_PATTERN : OPENAI_MODEL_PATTERN
  return pattern.test(cleaned) ? cleaned : ''
}

/**
 * Resolve providers in PREVIEW_PROVIDER_ORDER. A provider is included only
 * when BOTH its API key and its model id are configured as Edge secrets.
 */
export function resolveProviderConfig(env: EnvLike | undefined): PreviewProviderConfig[] {
  const rawOrder = env?.get('PREVIEW_PROVIDER_ORDER')?.trim() || DEFAULT_PROVIDER_ORDER
  const seen = new Set<PreviewProviderName>()
  const configs: PreviewProviderConfig[] = []
  for (const part of rawOrder.split(',')) {
    const name = part.trim().toLowerCase()
    if (!isPreviewProviderName(name) || seen.has(name)) continue
    seen.add(name)
    const apiKey = env?.get(KEY_SECRETS[name])?.trim()
    const model = normalizeModel(env?.get(MODEL_SECRETS[name]), name)
    if (!apiKey || !model) continue
    configs.push({ provider: name, apiKey, model })
  }
  return configs
}

/** Convert Gemini's uppercase RESPONSE_SCHEMA to strict JSON Schema for OpenAI-compatible providers. */
export function toStrictJsonSchema(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(toStrictJsonSchema)
  if (value === null || typeof value !== 'object') return value
  const result: Record<string, unknown> = {}
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    result[key] = key === 'type' && typeof entry === 'string' ? entry.toLowerCase() : toStrictJsonSchema(entry)
  }
  if (result.type === 'object') result.additionalProperties = false
  return result
}

function scoreGroqModel(id: string): number {
  let score = 0
  if (/instruct|instant|chat/i.test(id)) score += 100
  if (/reasoning|think|preview|speculative/i.test(id)) score -= 60
  if (/whisper|tts|playai|guard|safety|embedding|transcribe|asr|vision/i.test(id)) return -Infinity
  const size = id.match(/(\d+(?:\.\d+)?)\s*b\b/i)
  if (size) score += 100 / Math.max(1, Number(size[1]))
  if (/8b|20b|instant/i.test(id)) score += 30
  if (/70b|405b|123b/i.test(id)) score -= 30
  return score
}

function scoreOpenRouterModel(id: string, name: string): number {
  const combined = `${id} ${name}`
  if (/embedding|image|audio|tts|whisper|moderation/i.test(combined)) return -Infinity
  const free = /free/i.test(combined)
  if (!free) return -10
  let score = 100
  if (/flash|mini|haiku|8b|20b|lite|fast/i.test(combined)) score += 40
  if (/reasoning|think|r1|deepseek/i.test(combined)) score -= 20
  return score
}

async function fetchModelList(
  url: string,
  headers: Record<string, string>,
  signal: AbortSignal,
): Promise<unknown> {
  const controller = new AbortController()
  const onAbort = () => controller.abort()
  signal.addEventListener('abort', onAbort, { once: true })
  const timer = setTimeout(() => controller.abort(), DISCOVERY_TIMEOUT_MS)
  try {
    const response = await fetch(url, { headers, signal: controller.signal })
    if (!response.ok) return null
    return JSON.parse(await response.text())
  } catch {
    return null
  } finally {
    clearTimeout(timer)
    signal.removeEventListener('abort', onAbort)
  }
}

/** Discover available model ids from the provider's own model-list endpoint. Never hardcodes ids. */
export async function discoverPreviewModels(
  config: PreviewProviderConfig,
  signal: AbortSignal,
  cache = new Map<PreviewProviderName, string[]>(),
): Promise<string[]> {
  const cached = cache.get(config.provider)
  if (cached) return cached

  let models: string[] = []
  if (config.provider === 'gemini') {
    const payload = await fetchModelList(
      'https://generativelanguage.googleapis.com/v1beta/models?pageSize=100',
      { 'x-goog-api-key': config.apiKey },
      signal,
    ) as {
      models?: Array<{ name?: unknown; supportedGenerationMethods?: unknown }>
    } | null
    const candidates = (payload?.models ?? [])
      .filter((item) => {
        const name = normalizeModel(typeof item.name === 'string' ? item.name : undefined, 'gemini')
        const methods = Array.isArray(item.supportedGenerationMethods) ? item.supportedGenerationMethods : []
        return (
          name.startsWith('gemini-') &&
          !/embedding|imagen|veo|gemma|tts|audio/i.test(name) &&
          methods.includes('generateContent')
        )
      })
      .map((item) => normalizeModel(String(item.name), 'gemini'))
    models = [...new Set(candidates)].sort((a, b) => {
      const rank = (id: string) => (/flash/i.test(id) ? 2 : /pro/i.test(id) ? 1 : 0) - (/exp|preview/i.test(id) ? 1 : 0)
      return rank(b) - rank(a)
    })
  } else if (config.provider === 'groq') {
    const payload = await fetchModelList(
      'https://api.groq.com/openai/v1/models',
      { Authorization: `Bearer ${config.apiKey}` },
      signal,
    ) as { data?: Array<{ id?: unknown; active?: unknown }> } | null
    const ids = (payload?.data ?? [])
      .filter((item) => item.active !== false)
      .map((item) => normalizeModel(typeof item.id === 'string' ? item.id : undefined, 'groq'))
      .filter((id) => id && scoreGroqModel(id) > -Infinity)
    models = [...new Set(ids)].sort((a, b) => scoreGroqModel(b) - scoreGroqModel(a))
  } else {
    const payload = await fetchModelList(
      'https://openrouter.ai/api/v1/models',
      {
        Authorization: `Bearer ${config.apiKey}`,
        'HTTP-Referer': ORIGIN,
        'X-Title': 'Arcorbit',
      },
      signal,
    ) as { data?: Array<{ id?: unknown; name?: unknown }> } | null
    const entries = (payload?.data ?? [])
      .map((item) => ({
        id: normalizeModel(typeof item.id === 'string' ? item.id : undefined, 'openrouter'),
        name: typeof item.name === 'string' ? item.name : '',
      }))
      .filter((item) => item.id && scoreOpenRouterModel(item.id, item.name) > -Infinity)
      .sort((a, b) => scoreOpenRouterModel(b.id, b.name) - scoreOpenRouterModel(a.id, a.name))
    models = [...new Set(entries.map((item) => item.id))]
  }

  if (models.length > 0) cache.set(config.provider, models)
  return models
}

function extractGeminiText(payload: unknown): { text: string; blocked: boolean; truncated: boolean } {
  if (!payload || typeof payload !== 'object') return { text: '', blocked: false, truncated: false }
  const record = payload as {
    promptFeedback?: { blockReason?: unknown }
    candidates?: Array<{
      finishReason?: unknown
      content?: { parts?: Array<{ text?: unknown }> }
    }>
  }
  const blocked = Boolean(record.promptFeedback?.blockReason)
  const first = record.candidates?.[0]
  const text = (first?.content?.parts ?? [])
    .map((part) => (typeof part?.text === 'string' ? part.text : ''))
    .join('')
  return {
    text,
    blocked,
    truncated: first?.finishReason === 'MAX_TOKENS',
  }
}

function extractChatText(payload: unknown): { text: string; truncated: boolean } {
  if (!payload || typeof payload !== 'object') return { text: '', truncated: false }
  const record = payload as {
    choices?: Array<{
      finish_reason?: unknown
      message?: { content?: unknown }
    }>
  }
  const first = record.choices?.[0]
  const content = first?.message?.content
  const text = typeof content === 'string'
    ? content
    : Array.isArray(content)
      ? content
          .map((part) => (part && typeof part === 'object' && 'text' in part ? String((part as { text?: unknown }).text ?? '') : ''))
          .join('')
      : ''
  return { text, truncated: first?.finish_reason === 'length' }
}

/** Call one provider with strict JSON output; only internal call kinds are returned here. */
export async function callPreviewProvider(params: {
  config: PreviewProviderConfig
  model: string
  systemPrompt: string
  userPrompt: string
  responseSchema: Record<string, unknown>
  temperature: number
  maxOutputTokens: number
  thinkingBudget: number
  parentSignal: AbortSignal
}): Promise<ProviderCallOutcome> {
  const {
    config,
    model,
    systemPrompt,
    userPrompt,
    responseSchema,
    temperature,
    maxOutputTokens,
    thinkingBudget,
    parentSignal,
  } = params
  if (parentSignal.aborted) return { ok: false, kind: 'timeout' }

  const isGemini = config.provider === 'gemini'
  const headers: Record<string, string> = isGemini
    ? { 'Content-Type': 'application/json', 'x-goog-api-key': config.apiKey }
    : {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey}`,
        ...(config.provider === 'openrouter'
          ? { 'HTTP-Referer': ORIGIN, 'X-Title': 'Arcorbit' }
          : {}),
      }

  const strictPrompt = isGemini
    ? systemPrompt
    : `${systemPrompt}\n\nSTRICT JSON OUTPUT: Return exactly one JSON object that conforms to this JSON Schema, with no Markdown fences, no commentary and no extra keys.\n${JSON.stringify(toStrictJsonSchema(responseSchema))}`

  const endpoint = isGemini
    ? `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`
    : config.provider === 'groq'
      ? 'https://api.groq.com/openai/v1/chat/completions'
      : 'https://openrouter.ai/api/v1/chat/completions'

  const generationConfig: Record<string, unknown> = {
    temperature,
    topP: 0.9,
    maxOutputTokens,
    responseMimeType: 'application/json',
    responseSchema,
  }
  if (model.includes('2.5') || model.includes('thinking')) {
    generationConfig.thinkingConfig = { thinkingBudget }
  }

  const body: Record<string, unknown> = isGemini
    ? {
        systemInstruction: { parts: [{ text: strictPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig,
      }
    : {
        model,
        temperature,
        max_tokens: maxOutputTokens,
        stream: false,
        messages: [
          { role: 'system', content: strictPrompt },
          { role: 'user', content: userPrompt },
        ],
        response_format: { type: 'json_object' },
      }

  const controller = new AbortController()
  const onAbort = () => controller.abort()
  parentSignal.addEventListener('abort', onAbort, { once: true })
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)

  try {
    let response: Response
    try {
      response = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        signal: controller.signal,
      })
    } catch {
      // Server logs carry only the provider name and a status code; never keys,
      // URLs with query material, response bodies or raw error messages.
      console.warn('[project-builder] provider', { provider: config.provider, status: 0 })
      if (parentSignal.aborted || controller.signal.aborted) return { ok: false, kind: 'timeout' }
      return { ok: false, kind: 'provider_busy' }
    }

    if (!response.ok) {
      console.warn('[project-builder] provider', { provider: config.provider, status: response.status })
    }
    if (response.status === 429) return { ok: false, kind: 'rate_limited' }
    if (response.status === 404) return { ok: false, kind: 'model_not_found' }
    if (response.status === 503 || response.status === 500 || response.status === 502 || response.status === 504) {
      return { ok: false, kind: 'provider_busy' }
    }
    if (!response.ok) return { ok: false, kind: 'provider_busy' }

    let payload: unknown
    try {
      payload = JSON.parse(await response.text())
    } catch {
      return { ok: false, kind: 'invalid_output' }
    }

    if (isGemini) {
      const { text, blocked, truncated } = extractGeminiText(payload)
      if (blocked || !text || truncated) return { ok: false, kind: 'invalid_output' }
      return { ok: true, text }
    }
    const { text, truncated } = extractChatText(payload)
    if (!text || truncated) return { ok: false, kind: 'invalid_output' }
    return { ok: true, text }
  } finally {
    clearTimeout(timer)
    parentSignal.removeEventListener('abort', onAbort)
  }
}
