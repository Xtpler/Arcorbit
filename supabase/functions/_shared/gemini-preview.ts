import { z } from 'npm:zod@4'

import {
  callFallbackProvider,
  type FallbackConfig,
} from './preview-fallback.ts'
import {
  filesToBundle,
  isSecurityViolationError,
  neutralizeGeneratedJs,
  parseGeneratedProject,
  sanitizeText,
  type GeneratedProject,
  type PreviewAnalysis,
  type PreviewFile,
} from './preview-files.ts'

const MAX_ATTEMPTS = 4
const REQUEST_TIMEOUT_MS = 25_000
const TOTAL_DEADLINE_MS = 110_000
const DISCOVERY_TIMEOUT_MS = 3_000
const DEFAULT_MAX_OUTPUT_TOKENS = 16_384
const MAX_OUTPUT_TOKENS_LIMIT = 65_536
const MODEL_PATTERN = /^[a-z0-9][a-z0-9._-]*$/i
const BACKOFF_SCHEDULE_MS = [1_500, 3_500, 8_000]

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    language: { type: 'STRING', enum: ['en', 'ar'] },
    title: { type: 'STRING' },
    tagline: { type: 'STRING' },
    summary: { type: 'STRING' },
    pages: {
      type: 'ARRAY',
      items: { type: 'STRING' },
    },
    changeSummary: { type: 'STRING' },
    design: {
      type: 'OBJECT',
      properties: {
        primary: { type: 'STRING' },
        secondary: { type: 'STRING' },
        accent: { type: 'STRING' },
        mood: { type: 'STRING' },
      },
      required: ['primary', 'secondary', 'accent', 'mood'],
    },
    files: {
      type: 'OBJECT',
      properties: {
        html: { type: 'STRING' },
        css: { type: 'STRING' },
        js: { type: 'STRING' },
      },
      required: ['html', 'css', 'js'],
    },
  },
  required: [
    'language',
    'title',
    'tagline',
    'summary',
    'pages',
    'changeSummary',
    'design',
    'files',
  ],
}

export type PreviewLocale = 'ar' | 'en'

const BASE_SYSTEM_PROMPT = `You are Arcorbit's senior product designer and front-end engineer. You turn a client's idea into a complete, polished, interactive website prototype that runs immediately inside a sandboxed browser frame.

Return ONLY one JSON object that matches the requested response schema. Never wrap it in Markdown fences and never add commentary outside the JSON.

The prototype is a self-contained single-page web app made of exactly three files:
1. files.html — semantic markup that is inserted directly inside <body>. Do NOT include <html>, <head>, <body>, <script>, <style>, <link>, <meta>, <base>, <iframe>, <object>, or <embed> tags. Do NOT use inline on* event attributes, javascript: URLs, or a <form action>. Forms are fine when handled in JavaScript.
2. files.css — all visual styling and responsive rules. Use CSS custom properties, modern layout (grid/flex), fluid typography, hover/focus states, and @media queries. Do NOT use @import, external URLs, remote images, or remote fonts. Use system font stacks only (for example system-ui, "Segoe UI", Tahoma, Arial, sans-serif).
3. files.js — vanilla JavaScript wrapped in an IIFE. It runs after the markup is inserted, so the DOM is ready. Implement all interactions with addEventListener and in-memory state. Do NOT use fetch, XMLHttpRequest, WebSocket, EventSource, storage APIs (localStorage/sessionStorage/indexedDB), cookies, external scripts, dynamic imports, eval, new Function, window.open, location changes, document.write, postMessage, or references to window.parent/top/opener. Never access the network or the parent window. Call event.preventDefault() on form submissions.

BLOCKING DIALOGS ARE DISABLED IN THE SANDBOX:
- Never use alert(), confirm(), or prompt(). They are neutralized and cannot display.
- Show feedback with inline status messages in the page, or call the non-blocking helper window.__arcorbitToast('message') when a quick notification is needed. Never rely on a dialog return value for flow control.

The frame sandbox is opaque and blocks all network access, so the prototype must be fully self-contained:
- Never reference external images, icons, fonts, scripts, or styles. Draw imagery with inline <svg> elements (use gradients, shapes, and detailed product/illustration scenes) or data:image/svg+xml URLs. Decorative gradients and patterns are welcome.
- Never mention Arcorbit, the AI model, providers, prompts, or that this is an AI-generated demo inside the prototype copy.

ART DIRECTION
- Choose ONE concrete visual concept that fits the specific idea and state it in the "design.mood" field as a short, vivid sentence (for example: "Warm ceramic studio with cream paper textures, terracotta accents and hand-drawn line art").
- Build the palette from ONE neutral base, ONE accent color and ONE supporting color. Record the main three in "design.primary", "design.secondary" and "design.accent". Never use default dark-blue or navy page backgrounds. Never use purple-to-blue gradients unless the project idea is literally about those colors. Prefer distinctive, idea-driven color combinations with high contrast.
- Use one display typeface stack for headings and one body typeface stack using only system fonts. Create a clear type scale (for example clamp-based display, section heading, body, caption) and keep line lengths readable.
- Keep spacing, radii, borders and shadows consistent. Use layered surfaces, soft depth and restrained motion rather than a generic template.
- Vary section layouts: do not repeat the same hero-plus-three-cards structure. Mix editorial splits, asymmetric grids, feature bands, galleries, schedules or comparison layouts that fit the domain.
- Write realistic, domain-specific copy and data. Never use lorem ipsum, "Nexus", "Acme", "Brand", "Your Company", "Product 1" or other placeholder names. Invent a believable brand name and concrete details (people, dishes, services, prices, durations, dates, locations) that match the idea.
- Create distinct inline <svg> artwork for every card, product, dish, service or illustration — no broken image placeholders, no gray empty boxes, no generic icon-only cards.
- Include a genuinely working demo flow appropriate to the domain: for a store — catalogue with categories/search, product detail with options, working cart with quantities and live total, checkout summary and demo sign-in; for a restaurant — filterable menu, dish details, reservation form with validation and confirmation; for a clinic/booking — service selection, date/time slots, validated booking confirmation; for a portfolio — filterable work gallery, project detail view, contact form; for a SaaS/dashboard — demo login, interactive metrics, filters, tables and a record or task flow. Always include a demo sign-in/account flow when the idea implies users, customers or a dashboard.
- Make every navigation item, card action, tab and back button work. Multiple views live in the same document and are switched with JavaScript; hide inactive views, show the active one, and manage focus or scroll on view changes.
- Use visible :focus-visible states, semantic landmarks/headings, accessible labels, aria attributes where needed, 40px minimum tap targets and at least 4.5:1 text contrast.
- Be responsive from 360px phones to 1440px desktops: the header adapts (for example a working mobile menu toggle), grids collapse gracefully, nothing overflows horizontally and layouts respect reduced-motion preferences.

QUALITY REQUIREMENTS (the validator rejects outputs that miss these)
- At least 3 distinct, working views/screens implemented in code and listed in "pages".
- At least 4 distinct, realistic content items (cards, listings, dishes, services, projects, plans or records) with varied content.
- At least one inline <svg> element with domain-specific artwork.
- Background colors must not be only default blue or navy tones; use a neutral non-blue base with an accent color.
- Keep files compact but complete. Aim for roughly 8–28 KB of HTML, 6–18 KB of CSS, and 6–22 KB of JavaScript, and never exceed 200 KB total. Never truncate the code or leave TODO placeholders.

When a previous version is supplied and the user gives a follow-up instruction:
- Treat the instruction as an edit to the existing project. Change ONLY what the instruction asks for (for example colors, a new page/section, authentication, dashboard, cart behavior, content, layout tweak).
- Preserve everything else as faithfully as possible: keep all unrequested sections, copy, navigation items, colors, spacing, IDs, class names, SVG artwork, data and JavaScript behavior unchanged.
- Return the COMPLETE updated files (not a diff), the complete metadata, and a concise "changeSummary" describing what changed.
- Keep all previous functionality working after the change.`

function normalizeLocale(value: unknown): PreviewLocale | null {
  return value === 'ar' || value === 'en' ? value : null
}

function languageInstruction(locale: PreviewLocale | null): string {
  if (locale === 'ar') {
    return 'LANGUAGE REQUIREMENT: The visitor interface language is Arabic ("ar"). Write ALL visible interface copy, headings, body text, buttons, labels, validation messages, data and sample content in natural Modern Standard Arabic. Set the "language" field to "ar". Design the layout naturally for RTL using CSS logical properties (margin-inline, padding-inline, inset-inline, text-align: start/end), mirrored flows and right-to-left reading order. Treat the language of the project idea as a secondary hint only; even if the idea is written in English, every visible string must be Arabic.'
  }
  if (locale === 'en') {
    return 'LANGUAGE REQUIREMENT: The visitor interface language is English ("en"). Write ALL visible interface copy, headings, body text, buttons, labels, validation messages, data and sample content in clear, natural English. Set the "language" field to "en". Treat the language of the project idea as a secondary hint only; even if the idea is written in Arabic, every visible string must be English.'
  }
  return 'LANGUAGE REQUIREMENT: Write every visible string in the same language as the project idea: Arabic for Arabic ideas, English for English ideas. Set the "language" field to "ar" or "en" accordingly. For Arabic, design right-to-left layouts naturally using CSS logical properties while keeping the whole interface coherent.'
}

function buildSystemPrompt(locale: PreviewLocale | null): string {
  return `${BASE_SYSTEM_PROMPT}\n\n${languageInstruction(locale)}`
}

export interface PreviewGenerationBase {
  versionNumber: number
  title: string
  summary: string
  analysis: PreviewAnalysis
  files: PreviewFile[]
}

export interface PreviewGenerationInput {
  apiKey: string
  model?: string
  fallbackModels?: string | string[]
  idea: string
  locale?: PreviewLocale | string
  instruction?: string
  base?: PreviewGenerationBase | null
  /** Test seam for the total generation deadline. */
  deadlineMs?: number
  /** Secondary provider used once when Gemini returns 503/429/timeout. */
  fallbackProvider?: FallbackConfig['provider']
  fallbackApiKey?: string
  fallbackModel?: string
}

export type PreviewGenerationOutcome =
  | { ok: true; value: GeneratedProject; model: string; attempt: number }
  | {
      ok: false
      kind: 'provider_busy' | 'rate_limited' | 'invalid_output' | 'timeout'
      model: string
      attempt: number
      security?: boolean
    }

function buildUserPrompt(input: PreviewGenerationInput, repairNote?: string, previousOutput?: string): string {
  const sections: string[] = []
  const locale = normalizeLocale(input.locale)

  if (locale) {
    const label = locale === 'ar'
      ? 'Arabic ("ar") — all visible copy must be Arabic with natural RTL layout'
      : 'English ("en") — all visible copy must be English'
    sections.push(`Required interface language: ${label}`, '')
  }

  if (input.base) {
    const bundle = filesToBundle(input.base.files)
    sections.push(
      'You are editing an existing interactive prototype.',
      `Current version: v${input.base.versionNumber}`,
      `Current title: ${input.base.title}`,
      `Current tagline: ${input.base.analysis.tagline}`,
      `Current summary: ${input.base.summary}`,
      `Current pages: ${input.base.analysis.pages.join(', ')}`,
      `Current language: ${input.base.analysis.language}`,
      '',
      'Follow-up instruction from the client:',
      '"""',
      input.instruction || 'Refine the prototype while preserving its overall concept.',
      '"""',
      '',
      'Return the complete updated prototype as JSON. Apply only the requested changes and preserve everything else.',
      '',
      'Current files:',
      '--- index.html ---',
      bundle.html,
      '--- styles.css ---',
      bundle.css,
      '--- app.js ---',
      bundle.js,
    )
  } else {
    sections.push(
      'Create the first complete interactive prototype for this project idea.',
      '',
      'Project idea:',
      '"""',
      input.idea,
      '"""',
      '',
      'Analyze the idea and design the architecture, pages, components, visual identity, content and interactions yourself. Return the complete prototype as JSON.',
    )
  }

  if (repairNote) {
    sections.push(
      '',
      'A single targeted repair is needed. Fix ONLY the reported problem below; keep every other field, section, copy, style and interaction unchanged.',
      `Reported problem: ${repairNote}`,
    )
    if (previousOutput) {
      sections.push('', 'Your previous reply:', '"""', previousOutput.slice(0, 60_000), '"""')
    }
    sections.push('Return the complete corrected JSON object now.')
  }

  return sections.join('\n')
}

function normalizeModel(value: unknown): string {
  if (typeof value !== 'string') return ''
  const cleaned = sanitizeText(value, 80).replace(/^models\//, '')
  return MODEL_PATTERN.test(cleaned) ? cleaned : ''
}

function readFallbackList(value: string | string[] | undefined, envFallback: string | undefined): string[] {
  if (Array.isArray(value)) return value
  if (typeof value === 'string') return value.split(',')
  return typeof envFallback === 'string' ? envFallback.split(',') : []
}

export function resolveModelChain(
  model?: string,
  fallbackModels?: string | string[],
): string[] {
  const env = typeof Deno !== 'undefined' ? Deno.env : undefined
  const primary = normalizeModel(model ?? env?.get('GEMINI_MODEL'))
  const fallbackSource = fallbackModels ?? env?.get('GEMINI_MODEL_FALLBACKS')
  const fallbacks = readFallbackList(fallbackSource, env?.get('GEMINI_MODEL_FALLBACKS'))
  const chain: string[] = []
  for (const candidate of [primary, ...fallbacks.map((item) => normalizeModel(item))]) {
    if (candidate && !chain.includes(candidate)) chain.push(candidate)
  }
  return chain
}

let discoveredCache: { at: number; models: string[] } | null = null

/** Discover additional models exposed by the provider, used after configured models. */
async function discoverModels(apiKey: string, parentSignal: AbortSignal): Promise<string[]> {
  if (discoveredCache && Date.now() - discoveredCache.at < 10 * 60_000) {
    return discoveredCache.models
  }
  const controller = new AbortController()
  const onAbort = () => controller.abort()
  parentSignal.addEventListener('abort', onAbort, { once: true })
  const timeout = setTimeout(() => controller.abort(), DISCOVERY_TIMEOUT_MS)
  try {
    const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=100', {
      headers: { 'x-goog-api-key': apiKey },
      signal: controller.signal,
    })
    if (!response.ok) return []
    const payload = await response.json() as {
      models?: Array<{ name?: unknown; supportedGenerationMethods?: unknown }>
    }
    const models: string[] = []
    for (const item of payload.models ?? []) {
      const name = normalizeModel(item.name)
      const methods = Array.isArray(item.supportedGenerationMethods)
        ? item.supportedGenerationMethods
        : []
      if (
        name &&
        name.startsWith('gemini-') &&
        !/embedding|imagen|veo|gemma|tts|audio/i.test(name) &&
        methods.includes('generateContent') &&
        !models.includes(name)
      ) {
        models.push(name)
      }
    }
    discoveredCache = { at: Date.now(), models }
    return models
  } catch {
    return []
  } finally {
    clearTimeout(timeout)
    parentSignal.removeEventListener('abort', onAbort)
  }
}

function parseMaxOutputTokens(): number {
  const raw = typeof Deno !== 'undefined' ? Deno.env.get('GEMINI_MAX_OUTPUT_TOKENS') : ''
  const parsed = Number.parseInt(raw ?? '', 10)
  if (!Number.isFinite(parsed) || parsed < 512) return DEFAULT_MAX_OUTPUT_TOKENS
  return Math.min(parsed, MAX_OUTPUT_TOKENS_LIMIT)
}

function parseThinkingBudget(): number {
  const raw = typeof Deno !== 'undefined' ? Deno.env.get('GEMINI_THINKING_BUDGET') : ''
  const parsed = Number.parseInt(raw ?? '', 10)
  return Number.isFinite(parsed) ? Math.min(Math.max(parsed, 0), 8192) : 0
}

function extractCandidateText(payload: unknown): { text: string; finishReason: string; blockReason: string } {
  const payloadSchema = z.object({
    promptFeedback: z.object({ blockReason: z.string().optional() }).optional(),
    candidates: z.array(z.object({
      finishReason: z.string().optional(),
      content: z.object({
        parts: z.array(z.object({ text: z.string().optional() })).optional(),
      }).optional(),
    })).optional(),
  }).passthrough()
  const parsed = payloadSchema.safeParse(payload)
  if (!parsed.success) return { text: '', finishReason: '', blockReason: '' }
  const record = parsed.data
  const blockReason = record.promptFeedback?.blockReason ?? ''
  const first = record.candidates?.[0]
  const finishReason = first?.finishReason ?? ''
  const text = (first?.content?.parts ?? [])
    .map((part) => part.text ?? '')
    .join('')
  return { text, finishReason, blockReason }
}

function parseRetryAfter(header: string | null): number {
  if (!header) return 0
  const seconds = Number(header.trim())
  if (Number.isFinite(seconds) && seconds >= 0) return Math.min(seconds * 1000, 20_000)
  const date = Date.parse(header)
  if (Number.isFinite(date)) return Math.min(Math.max(0, date - Date.now()), 20_000)
  return 0
}

type GeminiCallResult =
  | { ok: true; text: string }
  | {
      ok: false
      kind: 'provider_busy' | 'rate_limited' | 'model_not_found' | 'timeout' | 'invalid_output' | 'blocked'
      retryAfterMs?: number
    }

async function callGemini(
  input: PreviewGenerationInput,
  model: string,
  userPrompt: string,
  parentSignal: AbortSignal,
): Promise<GeminiCallResult> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`
  const generationConfig: Record<string, unknown> = {
    temperature: input.base ? 0.45 : 0.7,
    topP: 0.9,
    maxOutputTokens: parseMaxOutputTokens(),
    responseMimeType: 'application/json',
    responseSchema: RESPONSE_SCHEMA,
  }
  if (model.includes('2.5') || model.includes('thinking')) {
    generationConfig.thinkingConfig = { thinkingBudget: parseThinkingBudget() }
  }

  const controller = new AbortController()
  const onAbort = () => controller.abort()
  parentSignal.addEventListener('abort', onAbort, { once: true })
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
  try {
    let response: Response
    try {
      response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': input.apiKey,
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: buildSystemPrompt(normalizeLocale(input.locale)) }],
          },
          contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
          generationConfig,
        }),
        signal: controller.signal,
      })
    } catch {
      if (parentSignal.aborted) return { ok: false, kind: 'timeout' }
      if (controller.signal.aborted) return { ok: false, kind: 'timeout' }
      return { ok: false, kind: 'provider_busy' }
    }

    if (response.status === 404) return { ok: false, kind: 'model_not_found' }
    if (response.status === 429) {
      return { ok: false, kind: 'rate_limited', retryAfterMs: parseRetryAfter(response.headers.get('retry-after')) }
    }
    if (response.status === 500 || response.status === 502 || response.status === 503 || response.status === 504) {
      return { ok: false, kind: 'provider_busy', retryAfterMs: parseRetryAfter(response.headers.get('retry-after')) }
    }
    if (!response.ok) return { ok: false, kind: 'blocked' }

    let bodyText: string
    try {
      bodyText = await response.text()
    } catch {
      if (parentSignal.aborted || controller.signal.aborted) return { ok: false, kind: 'timeout' }
      return { ok: false, kind: 'provider_busy' }
    }

    let payload: unknown
    try {
      payload = JSON.parse(bodyText)
    } catch {
      return { ok: false, kind: 'invalid_output' }
    }

    const { text, finishReason, blockReason } = extractCandidateText(payload)
    if (blockReason) return { ok: false, kind: 'blocked' }
    if (!text || finishReason === 'MAX_TOKENS') return { ok: false, kind: 'invalid_output' }
    return { ok: true, text }
  } finally {
    clearTimeout(timeoutId)
    parentSignal.removeEventListener('abort', onAbort)
  }
}

function wait(ms: number, signal: AbortSignal): Promise<void> {
  if (ms <= 0 || signal.aborted) return Promise.resolve()
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    const onAbort = () => {
      clearTimeout(timer)
      resolve()
    }
    signal.addEventListener('abort', onAbort, { once: true })
  })
}

function backoffDelay(attempt: number, retryAfterMs: number, remainingMs: number): number {
  const base = BACKOFF_SCHEDULE_MS[Math.min(Math.max(attempt - 1, 0), BACKOFF_SCHEDULE_MS.length - 1)]
  const jittered = Math.round(base * (0.85 + Math.random() * 0.3))
  const requested = Math.max(retryAfterMs, jittered)
  return Math.min(requested, Math.max(0, remainingMs - 1_500))
}

function finalize(
  kind: 'provider_busy' | 'rate_limited' | 'invalid_output' | 'timeout',
  model: string,
  attempt: number,
  security = false,
): PreviewGenerationOutcome {
  return { ok: false, kind, model, attempt, ...(security ? { security: true } : {}) }
}

function parseAndValidate(
  text: string,
  locale: PreviewLocale | null,
): { ok: true; value: GeneratedProject } | { ok: false; security: boolean; error: string } {
  const parsed = parseGeneratedProject(text)
  if (!parsed.ok) {
    return { ok: false, security: isSecurityViolationError(parsed.error), error: parsed.error }
  }
  let js = neutralizeGeneratedJs(parsed.value.files.find((file) => file.path === 'app.js')?.content ?? '')
  const files: PreviewFile[] = parsed.value.files.map((file) =>
    file.path === 'app.js' ? { ...file, content: js } : file,
  )
  const totalBytes = new TextEncoder().encode(files.map((file) => file.content).join('')).length
  if (totalBytes > 200 * 1024) {
    return { ok: false, security: false, error: 'Total preview size exceeds 200 KB' }
  }
  const value: GeneratedProject = { ...parsed.value, files }
  if (locale) value.analysis.language = locale
  return { ok: true, value }
}

export async function generatePreviewProject(
  input: PreviewGenerationInput,
): Promise<PreviewGenerationOutcome> {
  const configured = resolveModelChain(input.model, input.fallbackModels)
  if (configured.length === 0) {
    console.warn('[project-builder] generation', { code: 'provider_busy', model: 'none', attempt: 0 })
    return finalize('provider_busy', 'none', 0)
  }

  const locale = normalizeLocale(input.locale)
  const fallbackConfig: FallbackConfig | null =
    input.fallbackApiKey &&
    (input.fallbackProvider === 'openai' || input.fallbackProvider === 'anthropic')
      ? {
          provider: input.fallbackProvider,
          apiKey: input.fallbackApiKey,
          model: input.fallbackModel,
        }
      : null
  let fallbackUsed = false
  const deadlineMs = input.deadlineMs ?? TOTAL_DEADLINE_MS
  const deadlineController = new AbortController()
  let deadlineReached = false
  const deadlineTimer = setTimeout(() => {
    deadlineReached = true
    deadlineController.abort()
  }, deadlineMs)
  const startedAt = Date.now()

  let attempt = 0
  let repairUsed = false
  let repairNote = ''
  let previousOutput = ''
  let saw429Only = true
  let transientCount = 0
  let lastModel = configured[0]
  let lastCode: 'provider_busy' | 'rate_limited' | 'invalid_output' | 'timeout' = 'provider_busy'

  try {
    while (attempt < MAX_ATTEMPTS && !deadlineController.signal.aborted) {
      const remainingMs = deadlineMs - (Date.now() - startedAt)
      if (remainingMs < 2_000) break

      // Rotate so consecutive attempts never reuse the same overloaded model.
      let model = configured[attempt % configured.length]
      if (attempt >= configured.length) {
        const discovered = await discoverModels(input.apiKey, deadlineController.signal)
        const rotated = [...configured, ...discovered.filter((item) => !configured.includes(item))]
        model = rotated[attempt % rotated.length] ?? model
      }
      lastModel = model
      attempt += 1

      const response = await callGemini(
        input,
        model,
        buildUserPrompt(input, repairNote || undefined, previousOutput || undefined),
        deadlineController.signal,
      )

      if (!response.ok) {
        const safeCode =
          response.kind === 'rate_limited'
            ? 'rate_limited'
            : response.kind === 'timeout'
              ? 'timeout'
              : response.kind === 'invalid_output' || response.kind === 'blocked'
                ? 'invalid_output'
                : 'provider_busy'
        console.warn('[project-builder] generation', { code: safeCode, model, attempt })
        lastCode = safeCode
        if (response.kind !== 'rate_limited') saw429Only = false
        if (response.kind === 'provider_busy' || response.kind === 'rate_limited' || response.kind === 'timeout') {
          if (fallbackConfig && !fallbackUsed) {
            fallbackUsed = true
            const userPrompt = buildUserPrompt(input, repairNote || undefined, previousOutput || undefined)
            const fallbackOutcome = await callFallbackProvider({
              config: fallbackConfig,
              systemPrompt: buildSystemPrompt(locale),
              userPrompt,
              responseSchema: RESPONSE_SCHEMA,
              temperature: input.base ? 0.45 : 0.7,
              maxOutputTokens: parseMaxOutputTokens(),
              parentSignal: deadlineController.signal,
            })
            const fallbackModel = fallbackOutcome.ok ? fallbackOutcome.model : fallbackConfig.provider
            if (!fallbackOutcome.ok) {
              console.warn('[project-builder] generation fallback', {
                code: fallbackOutcome.kind,
                provider: fallbackConfig.provider,
                model: fallbackModel,
                attempt,
              })
              return finalize(fallbackOutcome.kind, fallbackModel, attempt)
            }
            const validatedFallback = parseAndValidate(fallbackOutcome.text, locale)
            if (validatedFallback.ok) {
              console.warn('[project-builder] generation', {
                code: 'ok',
                model: fallbackModel,
                attempt,
                provider: fallbackConfig.provider,
              })
              return { ok: true, value: validatedFallback.value, model: fallbackModel, attempt }
            }
            console.warn('[project-builder] generation fallback', {
              code: 'invalid_output',
              provider: fallbackConfig.provider,
              model: fallbackModel,
              attempt,
            })
            return finalize('invalid_output', fallbackModel, attempt, validatedFallback.security)
          }
          transientCount += 1
          if (attempt < MAX_ATTEMPTS) {
            await wait(
              backoffDelay(attempt, response.retryAfterMs ?? 0, deadlineMs - (Date.now() - startedAt)),
              deadlineController.signal,
            )
          }
          continue
        }
        if (response.kind === 'model_not_found') continue
        break
      }

      const validated = parseAndValidate(response.text, locale)
      if (validated.ok) {
        console.warn('[project-builder] generation', { code: 'ok', model, attempt })
        return { ok: true, value: validated.value, model, attempt }
      }

      console.warn('[project-builder] generation', { code: 'invalid_output', model, attempt })
      lastCode = 'invalid_output'
      saw429Only = false
      if (validated.security) {
        return finalize('invalid_output', model, attempt, true)
      }
      if (!repairUsed && attempt < MAX_ATTEMPTS) {
        repairUsed = true
        repairNote = validated.error
        previousOutput = response.text
        continue
      }
      break
    }
  } finally {
    clearTimeout(deadlineTimer)
    deadlineController.abort()
  }

  if (deadlineReached && lastCode !== 'invalid_output') {
    return finalize('timeout', lastModel, attempt)
  }
  if (lastCode === 'invalid_output') {
    return finalize('invalid_output', lastModel, attempt)
  }
  if (transientCount > 0 && saw429Only) {
    return finalize('rate_limited', lastModel, attempt)
  }
  return finalize('provider_busy', lastModel, attempt)
}
