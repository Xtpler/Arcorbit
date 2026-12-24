import { z } from 'npm:zod@4'

import {
  filesToBundle,
  parseGeneratedProject,
  sanitizeText,
  type GeneratedProject,
  type PreviewAnalysis,
  type PreviewFile,
} from './preview-files.ts'

const REQUEST_TIMEOUT_MS = 55_000
const DEFAULT_MAX_OUTPUT_TOKENS = 16_384
const MAX_OUTPUT_TOKENS_LIMIT = 65_536
const MODEL_PATTERN = /^[a-z0-9][a-z0-9._-]*$/i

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
3. files.js — vanilla JavaScript wrapped in an IIFE. It runs after the markup is inserted, so the DOM is ready. Implement all interactions with addEventListener and in-memory state. Do NOT use fetch, XMLHttpRequest, WebSocket, EventSource, storage APIs (localStorage/sessionStorage/indexedDB), cookies, external scripts, dynamic imports, eval, new Function, alert/confirm/prompt, window.open, location changes, document.write, postMessage, or references to window.parent/top/opener. Never access the network or the parent window. Call event.preventDefault() on form submissions.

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
}

export type PreviewGenerationOutcome =
  | { ok: true; value: GeneratedProject }
  | {
      ok: false
      kind: 'rate_limited' | 'timeout' | 'invalid_output' | 'provider_unavailable' | 'provider_error'
      detail: string
      modelsTried?: string[]
    }

function buildUserPrompt(input: PreviewGenerationInput, repairNote?: string): string {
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
      `Your previous reply was rejected by the validator: ${repairNote}`,
      'Return a corrected, complete JSON object that satisfies every rule and the response schema.',
    )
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

type GeminiCallResult =
  | { ok: true; text: string }
  | {
      ok: false
      kind: 'model_not_found' | 'rate_limited' | 'timeout' | 'provider_error'
      detail: string
      retryable: boolean
    }

async function callGemini(
  input: PreviewGenerationInput,
  model: string,
  userPrompt: string,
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
    } catch (error) {
      if (controller.signal.aborted || (error instanceof Error && error.name === 'AbortError')) {
        return { ok: false, kind: 'timeout', detail: 'generation_timeout', retryable: false }
      }
      const name = error instanceof Error ? error.name : 'unknown'
      return { ok: false, kind: 'provider_error', detail: `provider_request_failed:${name}`, retryable: true }
    }

    if (response.status === 404) {
      return { ok: false, kind: 'model_not_found', detail: 'model_not_found', retryable: false }
    }
    if (response.status === 429) {
      return { ok: false, kind: 'rate_limited', detail: 'provider_rate_limited', retryable: false }
    }
    if (!response.ok) {
      return {
        ok: false,
        kind: 'provider_error',
        detail: `provider_status_${response.status}`,
        retryable: response.status >= 500,
      }
    }

    let bodyText = ''
    try {
      bodyText = await response.text()
    } catch (error) {
      if (controller.signal.aborted || (error instanceof Error && error.name === 'AbortError')) {
        return { ok: false, kind: 'timeout', detail: 'generation_timeout', retryable: false }
      }
      const name = error instanceof Error ? error.name : 'unknown'
      return { ok: false, kind: 'provider_error', detail: `provider_read_failed:${name}`, retryable: true }
    }

    let payload: unknown
    try {
      payload = JSON.parse(bodyText)
    } catch {
      return { ok: false, kind: 'provider_error', detail: 'provider_invalid_json', retryable: true }
    }

    const { text, finishReason, blockReason } = extractCandidateText(payload)
    if (blockReason) {
      return { ok: false, kind: 'provider_error', detail: 'provider_blocked_prompt', retryable: false }
    }
    if (!text) {
      return {
        ok: false,
        kind: 'provider_error',
        detail: `provider_empty_output:${finishReason || 'unknown'}`,
        retryable: finishReason === 'MAX_TOKENS' ? false : true,
      }
    }
    if (finishReason === 'MAX_TOKENS') {
      return { ok: false, kind: 'provider_error', detail: 'generation_truncated', retryable: true }
    }
    return { ok: true, text }
  } finally {
    clearTimeout(timeoutId)
  }
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export async function generatePreviewProject(
  input: PreviewGenerationInput,
): Promise<PreviewGenerationOutcome> {
  const models = resolveModelChain(input.model, input.fallbackModels)
  if (models.length === 0) {
    console.warn('[project-builder] generation failed', { model: 'none', kind: 'provider_unavailable', detail: 'model_not_configured' })
    return { ok: false, kind: 'provider_unavailable', detail: 'model_not_configured' }
  }

  const locale = normalizeLocale(input.locale)
  const modelsTried: string[] = []
  let lastKind: 'rate_limited' | 'timeout' | 'invalid_output' | 'provider_unavailable' =
    'provider_unavailable'
  let lastDetail = 'provider_unavailable'
  let sawModelNotFound = false

  for (const model of models) {
    modelsTried.push(model)
    let repairNote = ''
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const userPrompt = buildUserPrompt(input, repairNote)
      const response = await callGemini(input, model, userPrompt)
      if (!response.ok) {
        if (response.kind === 'model_not_found') {
          console.warn('[project-builder] model_not_found', model)
          sawModelNotFound = true
          lastKind = 'provider_unavailable'
          lastDetail = 'model_not_found'
          break
        }
        if (response.kind === 'rate_limited') {
          console.warn('[project-builder] generation attempt failed', { model, kind: response.kind, detail: response.detail })
          lastKind = 'rate_limited'
          lastDetail = response.detail
          break
        }
        if (response.kind === 'timeout') {
          console.warn('[project-builder] generation attempt failed', { model, kind: response.kind, detail: response.detail })
          lastKind = 'timeout'
          lastDetail = response.detail
          break
        }
        if (response.retryable && attempt === 0) {
          console.warn('[project-builder] generation retry scheduled', { model, kind: response.kind, detail: response.detail })
          await wait(700)
          continue
        }
        console.warn('[project-builder] generation attempt failed', { model, kind: response.kind, detail: response.detail })
        lastKind = 'provider_unavailable'
        lastDetail = response.detail
        break
      }

      const parsed = parseGeneratedProject(response.text)
      if (parsed.ok) {
        if (locale) parsed.value.analysis.language = locale
        return { ok: true, value: parsed.value }
      }
      console.warn('[project-builder] generation validation failed', { model, kind: 'invalid_output', detail: parsed.error })
      lastKind = 'invalid_output'
      lastDetail = parsed.error
      repairNote = parsed.error
    }
  }

  if (lastKind === 'invalid_output') {
    return { ok: false, kind: 'invalid_output', detail: lastDetail, modelsTried }
  }
  if (lastKind === 'rate_limited') {
    return { ok: false, kind: 'rate_limited', detail: lastDetail, modelsTried }
  }
  if (lastKind === 'timeout') {
    return { ok: false, kind: 'timeout', detail: lastDetail, modelsTried }
  }
  return {
    ok: false,
    kind: 'provider_unavailable',
    detail: sawModelNotFound ? 'model_not_found' : lastDetail,
    modelsTried,
  }
}
