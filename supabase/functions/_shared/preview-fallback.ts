export type FallbackProvider = 'openai' | 'anthropic'

export interface FallbackConfig {
  provider: FallbackProvider
  apiKey: string
  /** Optional model override; defaults are reasonable JSON-capable models. */
  model?: string
}

export type FallbackErrorKind = 'provider_busy' | 'rate_limited' | 'timeout'

export type FallbackCallResult =
  | { ok: true; text: string; model: string }
  | { ok: false; kind: FallbackErrorKind }

const DEFAULT_MODELS: Record<FallbackProvider, string> = {
  openai: 'gpt-4o-mini',
  anthropic: 'claude-sonnet-4-5-20250929',
}

const FALLBACK_TIMEOUT_MS = 40_000

/** Secrets are read only in the Supabase Edge Function runtime, never in browser code. */
export function resolveFallbackConfig(
  env: { get(name: string): string | undefined } | undefined,
): FallbackConfig | null {
  const provider = env?.get('PREVIEW_PROVIDER_FALLBACK')?.trim().toLowerCase()
  if (provider !== 'openai' && provider !== 'anthropic') return null
  const apiKey = env?.get(provider === 'openai' ? 'OPENAI_API_KEY' : 'ANTHROPIC_API_KEY')?.trim()
  if (!apiKey) return null
  const model = env?.get(provider === 'openai' ? 'OPENAI_MODEL' : 'ANTHROPIC_MODEL')?.trim()
  return { provider, apiKey, model: model || DEFAULT_MODELS[provider] }
}

/** Convert Gemini's uppercase RESPONSE_SCHEMA to strict JSON Schema for OpenAI/Anthropic. */
function toJsonSchema(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(toJsonSchema)
  if (value === null || typeof value !== 'object') return value
  const result: Record<string, unknown> = {}
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    result[key] =
      key === 'type' && typeof entry === 'string' ? entry.toLowerCase() : toJsonSchema(entry)
  }
  if (result.type === 'object') {
    result.additionalProperties = false
  }
  return result
}

function extractOpenAiText(payload: unknown): string {
  if (!payload || typeof payload !== 'object') return ''
  const choices = (payload as { choices?: unknown }).choices
  if (!Array.isArray(choices)) return ''
  const content = (choices[0] as { message?: { content?: unknown } } | undefined)?.message?.content
  return typeof content === 'string' ? content : ''
}

function extractAnthropicText(payload: unknown): string {
  if (!payload || typeof payload !== 'object') return ''
  const record = payload as { content?: unknown; output_text?: unknown }
  if (typeof record.output_text === 'string') return record.output_text
  if (!Array.isArray(record.content)) return ''
  return record.content
    .map((block) => (block && typeof block === 'object' ? (block as { text?: unknown }).text : ''))
    .filter((part): part is string => typeof part === 'string')
    .join('')
}

export async function callFallbackProvider(params: {
  config: FallbackConfig
  systemPrompt: string
  userPrompt: string
  responseSchema: Record<string, unknown>
  temperature: number
  maxOutputTokens: number
  parentSignal: AbortSignal
}): Promise<FallbackCallResult> {
  const { config, systemPrompt, userPrompt, responseSchema, temperature, maxOutputTokens, parentSignal } = params
  const model = config.model?.trim() || DEFAULT_MODELS[config.provider]
  const schema = toJsonSchema(responseSchema) as Record<string, unknown>
  const isOpenAi = config.provider === 'openai'
  const endpoint = isOpenAi
    ? 'https://api.openai.com/v1/chat/completions'
    : 'https://api.anthropic.com/v1/messages'
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(isOpenAi
      ? { Authorization: `Bearer ${config.apiKey}` }
      : { 'x-api-key': config.apiKey, 'anthropic-version': '2023-06-01' }),
  }
  const body: Record<string, unknown> = isOpenAi
    ? {
        model,
        temperature,
        max_tokens: maxOutputTokens,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        response_format: {
          type: 'json_schema',
          json_schema: { name: 'arcorbit_preview', strict: true, schema },
        },
      }
    : {
        model,
        temperature,
        max_tokens: maxOutputTokens,
        system: systemPrompt,
        messages: [{ role: 'user', content: userPrompt }],
        output_format: { type: 'json_schema', schema },
      }

  if (parentSignal.aborted) return { ok: false, kind: 'timeout' }

  const controller = new AbortController()
  const onAbort = () => controller.abort()
  parentSignal.addEventListener('abort', onAbort, { once: true })
  const timeoutId = setTimeout(() => controller.abort(), FALLBACK_TIMEOUT_MS)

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
      return { ok: false, kind: parentSignal.aborted || controller.signal.aborted ? 'timeout' : 'provider_busy' }
    }

    if (response.status === 429) return { ok: false, kind: 'rate_limited' }
    if (!response.ok) {
      return { ok: false, kind: parentSignal.aborted || controller.signal.aborted ? 'timeout' : 'provider_busy' }
    }

    let payload: unknown
    try {
      payload = JSON.parse(await response.text())
    } catch {
      return { ok: false, kind: 'provider_busy' }
    }
    const text = isOpenAi ? extractOpenAiText(payload) : extractAnthropicText(payload)
    return text ? { ok: true, text, model } : { ok: false, kind: 'provider_busy' }
  } finally {
    clearTimeout(timeoutId)
    parentSignal.removeEventListener('abort', onAbort)
  }
}
