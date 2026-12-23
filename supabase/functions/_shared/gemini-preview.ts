import {
  filesToBundle,
  parseGeneratedProject,
  sanitizeText,
  type GeneratedProject,
  type PreviewAnalysis,
  type PreviewFile,
} from './preview-files.ts'

const DEFAULT_MODEL = 'gemini-2.5-flash'
const REQUEST_TIMEOUT_MS = 55_000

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

const SYSTEM_PROMPT = `You are Arcorbit's senior product designer and front-end engineer. You turn a client's idea into a complete, polished, interactive website prototype that runs immediately inside a sandboxed browser frame.

Return ONLY one JSON object that matches the requested response schema. Never wrap it in Markdown fences and never add commentary outside the JSON.

The prototype is a self-contained single-page web app made of exactly three files:
1. files.html — semantic markup that is inserted directly inside <body>. Do NOT include <html>, <head>, <body>, <script>, <style>, <link>, <meta>, <base>, <iframe>, <object>, or <embed> tags. Do NOT use inline on* event attributes, javascript: URLs, or a <form action>. Forms are fine when handled in JavaScript.
2. files.css — all visual styling and responsive rules. Use CSS custom properties, modern layout (grid/flex), fluid typography, hover/focus states, and @media queries. Do NOT use @import, external URLs, remote images, or remote fonts. Use system font stacks only (for example system-ui, "Segoe UI", Tahoma, Arial, sans-serif).
3. files.js — vanilla JavaScript wrapped in an IIFE. It runs after the markup is inserted, so the DOM is ready. Implement all interactions with addEventListener and in-memory state. Do NOT use fetch, XMLHttpRequest, WebSocket, EventSource, storage APIs (localStorage/sessionStorage/indexedDB), cookies, external scripts, dynamic imports, eval, new Function, alert/confirm/prompt, window.open, location changes, document.write, or references to window.parent/top/opener. Never access the network. Call event.preventDefault() on form submissions.

The frame sandbox is opaque and blocks all network access, so the prototype must be fully self-contained:
- Never reference external images, icons, fonts, scripts, or styles. Draw imagery with inline <svg> elements (use gradients, shapes, and detailed product/illustration scenes) or data:image/svg+xml URLs. Decorative gradients and patterns are welcome.
- Use realistic, domain-specific content in the same language as the project idea: Arabic for Arabic ideas, English for English ideas. Set the "language" field to "ar" or "en". For Arabic, design right-to-left layouts naturally (use CSS logical properties such as margin-inline, padding-inline, inset-inline, text-align: start/end) while keeping the whole interface coherent.

What the prototype must include:
- A distinct brand identity derived from the idea: brand name, tagline, logo/wordmark (text or inline SVG), color palette, typography scale, spacing, and a clear visual mood. Design should feel premium and specific to the idea, never like a generic template.
- A complete homepage or primary view with a compact navigation menu, hero section, and meaningful content sections tailored to the domain.
- Multiple working views/pages in the same document, switched with JavaScript (for example: Home, Catalogue/Menu/Services, Item detail, Cart/Booking/Account, Contact). Navigation links, cards, "view details" buttons, and back buttons must all actually work. Hide inactive views and show the active one; scroll to top or manage focus appropriately when views change.
- Real interactivity that matches the domain. Examples: for a store — product catalogue with categories/search, product detail with size/color selection, working cart with add/remove/quantity and live total, checkout summary and demo sign-in; for a restaurant — filterable menu, dish details, reservation form with validation and confirmation; for a clinic/booking — service selection, date/time slots, validated booking confirmation; for a portfolio — filterable work gallery, project detail modal/view, contact form; for a SaaS/dashboard — demo login, interactive metrics, filters, tables, and a task or record flow. Always include a demo sign-in/account flow when the idea implies users, customers, or a dashboard.
- Rich content: at least 4–8 realistic items/cards/services with varied names, descriptions, prices/ratings/durations where relevant, and distinct inline SVG artwork for each card or item — no broken image placeholders, no gray empty boxes, no lorem ipsum.
- Responsive behavior from 360px phones to 1440px desktops: the header adapts (for example a working mobile menu toggle), grids collapse gracefully, tap targets are at least 40px, no horizontal overflow. Use accessible labels, aria attributes where needed, visible :focus-visible styles, semantic landmarks/headings, and respect prefers-reduced-motion for animations.
- Visual polish: layered surfaces, soft shadows, subtle borders, restrained motion, consistent radii, and a coherent accent color. Avoid external assets and avoid default browser-looking controls.
- Keep files compact but complete. Aim for roughly 8–28 KB of HTML, 6–18 KB of CSS, and 6–22 KB of JavaScript. Never truncate the code or leave TODO placeholders.

When a previous version is supplied and the user gives a follow-up instruction:
- Treat the instruction as an edit to the existing project. Change ONLY what the instruction asks for (for example colors, a new page/section, authentication, dashboard, cart behavior, content, layout tweak).
- Preserve everything else as faithfully as possible: keep all unrequested sections, copy, navigation items, colors, spacing, IDs, class names, SVG artwork, data and JavaScript behavior unchanged.
- Return the COMPLETE updated files (not a diff), the complete metadata, and a concise "changeSummary" describing what changed.
- Keep all previous functionality working after the change.`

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
  idea: string
  instruction?: string
  base?: PreviewGenerationBase | null
}

export type PreviewGenerationOutcome =
  | { ok: true; value: GeneratedProject }
  | { ok: false; kind: 'rate_limited' | 'timeout' | 'invalid_output' | 'provider_error'; detail: string }

function buildUserPrompt(input: PreviewGenerationInput, repairNote?: string): string {
  const sections: string[] = []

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

function resolveModel(model?: string): string {
  const cleaned = sanitizeText(model || DEFAULT_MODEL, 80).replace(/^models\//, '')
  return /^[a-z0-9][a-z0-9._-]*$/i.test(cleaned) ? cleaned : DEFAULT_MODEL
}

function extractCandidateText(payload: unknown): { text: string; finishReason: string; blockReason: string } {
  if (typeof payload !== 'object' || payload === null) {
    return { text: '', finishReason: '', blockReason: '' }
  }
  const record = payload as Record<string, unknown>
  const feedback = typeof record.promptFeedback === 'object' && record.promptFeedback !== null
    ? record.promptFeedback as Record<string, unknown>
    : {}
  const blockReason = typeof feedback.blockReason === 'string' ? feedback.blockReason : ''
  const candidates = Array.isArray(record.candidates) ? record.candidates : []
  const first = typeof candidates[0] === 'object' && candidates[0] !== null
    ? candidates[0] as Record<string, unknown>
    : {}
  const finishReason = typeof first.finishReason === 'string' ? first.finishReason : ''
  const content = typeof first.content === 'object' && first.content !== null
    ? first.content as Record<string, unknown>
    : {}
  const parts = Array.isArray(content.parts) ? content.parts : []
  const text = parts
    .map((part) => {
      if (typeof part !== 'object' || part === null) return ''
      const textValue = (part as Record<string, unknown>).text
      return typeof textValue === 'string' ? textValue : ''
    })
    .join('')
  return { text, finishReason, blockReason }
}

async function callGemini(
  input: PreviewGenerationInput,
  model: string,
  userPrompt: string,
): Promise<
  | { ok: true; text: string }
  | { ok: false; kind: 'rate_limited' | 'timeout' | 'provider_error'; detail: string; retryable: boolean }
> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`
  const thinkingBudget = Number.parseInt(
    (typeof Deno !== 'undefined' ? Deno.env.get('GEMINI_THINKING_BUDGET') : '') ?? '0',
    10,
  )
  const generationConfig: Record<string, unknown> = {
    temperature: input.base ? 0.45 : 0.7,
    topP: 0.9,
    maxOutputTokens: 16_384,
    responseMimeType: 'application/json',
    responseSchema: RESPONSE_SCHEMA,
  }
  if (model.includes('2.5') || model.includes('thinking')) {
    generationConfig.thinkingConfig = {
      thinkingBudget: Number.isFinite(thinkingBudget) ? Math.min(Math.max(thinkingBudget, 0), 8192) : 0,
    }
  }

  let response: Response
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': input.apiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig,
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    })
  } catch (error) {
    const name = error instanceof Error ? error.name : 'unknown'
    if (name === 'TimeoutError' || name === 'AbortError') {
      return { ok: false, kind: 'timeout', detail: 'Gemini request timed out.', retryable: false }
    }
    return { ok: false, kind: 'provider_error', detail: `Gemini request failed (${name}).`, retryable: true }
  }

  let bodyText = ''
  try {
    bodyText = await response.text()
  } catch (error) {
    const name = error instanceof Error ? error.name : 'unknown'
    return { ok: false, kind: 'provider_error', detail: `Gemini response could not be read (${name}).`, retryable: true }
  }

  if (!response.ok) {
    if (response.status === 429) {
      return { ok: false, kind: 'rate_limited', detail: 'Gemini rate limit reached.', retryable: false }
    }
    return {
      ok: false,
      kind: 'provider_error',
      detail: `Gemini responded with status ${response.status}.`,
      retryable: response.status >= 500,
    }
  }

  let payload: unknown
  try {
    payload = JSON.parse(bodyText)
  } catch {
    return { ok: false, kind: 'provider_error', detail: 'Gemini returned a non-JSON response.', retryable: true }
  }

  const { text, finishReason, blockReason } = extractCandidateText(payload)
  if (blockReason) {
    return { ok: false, kind: 'provider_error', detail: `Gemini blocked the prompt (${blockReason}).`, retryable: false }
  }
  if (!text) {
    return {
      ok: false,
      kind: 'provider_error',
      detail: `Gemini returned no content (${finishReason || 'unknown'}).`,
      retryable: finishReason === 'MAX_TOKENS' ? false : true,
    }
  }
  if (finishReason === 'MAX_TOKENS') {
    return { ok: false, kind: 'provider_error', detail: 'Gemini output was truncated.', retryable: true }
  }
  return { ok: true, text }
}

export async function generatePreviewProject(
  input: PreviewGenerationInput,
): Promise<PreviewGenerationOutcome> {
  const model = resolveModel(input.model)
  let repairNote = ''
  let lastError = 'The preview could not be generated.'

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const userPrompt = buildUserPrompt(input, repairNote)
    const response = await callGemini(input, model, userPrompt)
    if (!response.ok) {
      if (!response.retryable || attempt > 0) {
        lastError = response.detail
        return { ok: false, kind: response.kind, detail: response.detail }
      }
      await new Promise((resolve) => setTimeout(resolve, 700))
      continue
    }

    const parsed = parseGeneratedProject(response.text)
    if (parsed.ok) {
      return { ok: true, value: parsed.value }
    }
    lastError = parsed.error
    repairNote = parsed.error
  }

  return { ok: false, kind: 'invalid_output', detail: lastError }
}
