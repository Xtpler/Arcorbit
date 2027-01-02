import {
  callPreviewProvider,
  discoverPreviewModels,
  resolveProviderConfig,
  type EnvLike,
  type PreviewProviderConfig,
  type PreviewProviderName,
  type SafeErrorCode,
} from './preview-providers.ts'
import {
  filesToBundle,
  isSecurityViolationError,
  neutralizeGeneratedJs,
  parseGeneratedProject,
  type GeneratedProject,
  type PreviewAnalysis,
  type PreviewFile,
} from './preview-files.ts'

export { resolveProviderConfig }
export type { EnvLike, PreviewProviderConfig, SafeErrorCode }

const TOTAL_DEADLINE_MS = 110_000
const MAX_MODELS_PER_PROVIDER = 3
const DEFAULT_MAX_OUTPUT_TOKENS = 16_384
const MAX_OUTPUT_TOKENS_LIMIT = 65_536

export const RESPONSE_SCHEMA = {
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
  /** Optional explicit provider list; otherwise resolved from Edge secrets. */
  providers?: PreviewProviderConfig[]
  /** Optional environment seam for tests; production uses Deno.env. */
  env?: EnvLike
  idea: string
  locale?: PreviewLocale | string
  instruction?: string
  base?: PreviewGenerationBase | null
  /** Test seam for the total generation deadline. */
  deadlineMs?: number
}

export type PreviewGenerationOutcome =
  | { ok: true; value: GeneratedProject; model: string; attempt: number }
  | {
      ok: false
      kind: SafeErrorCode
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

function parseIntSecret(raw: string | undefined, fallback: number, min: number, max: number): number {
  const parsed = Number.parseInt(raw ?? '', 10)
  if (!Number.isFinite(parsed) || parsed < min) return fallback
  return Math.min(parsed, max)
}

function parseAndValidate(
  text: string,
  locale: PreviewLocale | null,
): { ok: true; value: GeneratedProject } | { ok: false; security: boolean; error: string } {
  const parsed = parseGeneratedProject(text)
  if (!parsed.ok) {
    return { ok: false, security: isSecurityViolationError(parsed.error), error: parsed.error }
  }
  const js = neutralizeGeneratedJs(parsed.value.files.find((file) => file.path === 'app.js')?.content ?? '')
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

function safeKind(
  kind: 'provider_busy' | 'rate_limited' | 'timeout' | 'model_not_found' | 'invalid_output',
): SafeErrorCode {
  if (kind === 'rate_limited') return 'rate_limited'
  if (kind === 'timeout') return 'timeout'
  return 'provider_busy'
}

function finalize(
  kind: SafeErrorCode,
  model: string,
  attempt: number,
  security = false,
): PreviewGenerationOutcome {
  return { ok: false, kind, model, attempt, ...(security ? { security: true } : {}) }
}

/** Run providers in secret-configured order; expose only one of three safe codes on failure. */
export async function generatePreviewProject(
  input: PreviewGenerationInput,
): Promise<PreviewGenerationOutcome> {
  const env = input.env ?? (typeof Deno !== 'undefined' ? Deno.env : undefined)
  const providers = input.providers ?? resolveProviderConfig(env)
  if (providers.length === 0) {
    console.warn('[project-builder] generation', { code: 'provider_busy', attempt: 0 })
    return finalize('provider_busy', 'none', 0)
  }

  const locale = normalizeLocale(input.locale)
  const systemPrompt = buildSystemPrompt(locale)
  const temperature = input.base ? 0.45 : 0.7
  const maxOutputTokens = parseIntSecret(env?.get('GEMINI_MAX_OUTPUT_TOKENS'), DEFAULT_MAX_OUTPUT_TOKENS, 512, MAX_OUTPUT_TOKENS_LIMIT)
  const thinkingBudget = parseIntSecret(env?.get('GEMINI_THINKING_BUDGET'), 0, 0, 8192)
  const deadlineMs = input.deadlineMs ?? TOTAL_DEADLINE_MS
  const deadlineController = new AbortController()
  let deadlineReached = false
  const deadlineTimer = setTimeout(() => {
    deadlineReached = true
    deadlineController.abort()
  }, deadlineMs)

  let attempt = 0
  let repairUsed = false
  let saw429Only = true
  let sawTransient = false
  let lastCode: SafeErrorCode = 'provider_busy'
  const discoveryCache = new Map<PreviewProviderName, string[]>()

  try {
    for (const config of providers) {
      if (deadlineController.signal.aborted) break
      const models = config.model
        ? [config.model]
        : (await discoverPreviewModels(config, deadlineController.signal, discoveryCache))
            .slice(0, MAX_MODELS_PER_PROVIDER)
      if (models.length === 0) continue

      for (const model of models) {
        if (deadlineController.signal.aborted) break
        const userPrompt = buildUserPrompt(input)
        attempt += 1
        const response = await callPreviewProvider({
          config,
          model,
          systemPrompt,
          userPrompt,
          responseSchema: RESPONSE_SCHEMA,
          temperature,
          maxOutputTokens,
          thinkingBudget,
          parentSignal: deadlineController.signal,
        })

        if (!response.ok) {
          const code = safeKind(response.kind)
          console.warn('[project-builder] generation', { code, attempt })
          lastCode = code
          if (code !== 'rate_limited') saw429Only = false
          sawTransient = true
          if (response.kind === 'model_not_found') continue
          break
        }

        let validated = parseAndValidate(response.text, locale)
        if (validated.ok) {
          console.warn('[project-builder] generation', { code: 'ok', attempt })
          return { ok: true, value: validated.value, model, attempt }
        }
        if (validated.security) {
          console.warn('[project-builder] generation', { code: 'provider_busy', attempt })
          return finalize('provider_busy', model, attempt, true)
        }

        saw429Only = false
        lastCode = 'provider_busy'
        console.warn('[project-builder] generation', { code: 'provider_busy', attempt })

        if (!repairUsed && !deadlineController.signal.aborted) {
          repairUsed = true
          attempt += 1
          const repair = await callPreviewProvider({
            config,
            model,
            systemPrompt,
            userPrompt: buildUserPrompt(input, validated.error, response.text),
            responseSchema: RESPONSE_SCHEMA,
            temperature,
            maxOutputTokens,
            thinkingBudget,
            parentSignal: deadlineController.signal,
          })
          if (repair.ok) {
            validated = parseAndValidate(repair.text, locale)
            if (validated.ok) {
              console.warn('[project-builder] generation', { code: 'ok', attempt })
              return { ok: true, value: validated.value, model, attempt }
            }
            if (validated.security) {
              console.warn('[project-builder] generation', { code: 'provider_busy', attempt })
              return finalize('provider_busy', model, attempt, true)
            }
          } else {
            const repairCode = safeKind(repair.kind)
            console.warn('[project-builder] generation', { code: repairCode, attempt })
            lastCode = repairCode
            if (repairCode !== 'rate_limited') saw429Only = false
            if (repair.kind === 'model_not_found') continue
          }
        }
        break
      }
    }
  } finally {
    clearTimeout(deadlineTimer)
    deadlineController.abort()
  }

  if (deadlineReached && lastCode !== 'rate_limited') {
    return finalize('timeout', 'none', attempt)
  }
  if (saw429Only && sawTransient) {
    return finalize('rate_limited', 'none', attempt)
  }
  return finalize(lastCode, 'none', attempt)
}
