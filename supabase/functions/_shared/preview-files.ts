import { z } from 'npm:zod@4'

import { PREVIEW_DIALOG_NEUTRALIZER } from './preview-runtime-document.ts'

export { PREVIEW_DIALOG_NEUTRALIZER }

export type PreviewFilePath = 'index.html' | 'styles.css' | 'app.js'
export type PreviewFileLanguage = 'html' | 'css' | 'js'

export interface PreviewFile {
  path: PreviewFilePath
  language: PreviewFileLanguage
  content: string
}

export interface PreviewAnalysis {
  language: 'ar' | 'en'
  title: string
  tagline: string
  summary: string
  pages: string[]
  design: {
    primary: string
    secondary: string
    accent: string
    mood: string
  }
}

export interface GeneratedProject {
  analysis: PreviewAnalysis
  files: PreviewFile[]
  changeSummary: string
}

export type GeneratedProjectResult =
  | { ok: true; value: GeneratedProject }
  | { ok: false; error: string }

const MAX_HTML_LENGTH = 70_000
const MAX_CSS_LENGTH = 50_000
const MAX_JS_LENGTH = 70_000
const MAX_TOTAL_BYTES = 200 * 1024
const COLOR_PATTERN = /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i
const ARABIC_PATTERN = /[\u0600-\u06ff]/

const colorSchema = z.string().trim().regex(COLOR_PATTERN)
const generatedProjectSchema = z.object({
  language: z.enum(['ar', 'en']).optional(),
  title: z.string().trim().min(1).max(240),
  tagline: z.string().trim().min(1).max(480),
  summary: z.string().trim().min(1).max(4000),
  pages: z.array(z.string().trim().min(1).max(160)).max(12).optional().default([]),
  changeSummary: z.string().trim().max(2000).optional().default(''),
  design: z.object({
    primary: colorSchema,
    secondary: colorSchema,
    accent: colorSchema,
    mood: z.string().trim().min(1).max(120),
  }).strict(),
  files: z.object({
    html: z.string().trim().min(40).max(MAX_HTML_LENGTH),
    css: z.string().trim().min(20).max(MAX_CSS_LENGTH),
    js: z.string().trim().min(80).max(MAX_JS_LENGTH),
  }).strict(),
}).strict()

function isDisallowedControl(code: number): boolean {
  return (
    code <= 0x08 ||
    code === 0x0b ||
    code === 0x0c ||
    (code >= 0x0e && code <= 0x1f) ||
    code === 0x7f
  )
}

export function sanitizeText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return ''
  const cleaned = Array.from(value.normalize('NFKC'))
    .filter((char) => !isDisallowedControl(char.codePointAt(0) ?? 0))
    .join('')
    .trim()
  return Array.from(cleaned).slice(0, maxLength).join('')
}

function stripCodeFence(text: string): string {
  const trimmed = text.trim()
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i)
  return fenced ? fenced[1].trim() : trimmed
}

function validateHtml(html: string): string | null {
  if (html.length > MAX_HTML_LENGTH) return 'HTML file is too large.'
  const forbiddenTags = /<\s*\/?\s*(?:script|style|link|meta|base|iframe|object|embed|frame|frameset)\b/i
  if (forbiddenTags.test(html)) return 'HTML contains a forbidden tag.'
  if (/\son(?:click|dblclick|change|input|submit|reset|load|unload|error|focus|blur|keydown|keyup|keypress|mouse\w+|pointer\w+|touch\w+|drag\w*|drop|scroll|wheel|toggle|animation\w+|transition\w+|select|play|pause|ended|contextmenu|copy|cut|paste|before\w+|after\w+|resize|hashchange|popstate|storage|message|invalid|ratechange|volumechange|waiting|playing|stalled|suspend|seeking|seeked|timeupdate|durationchange|loaded\w+|canplay\w*|progress|abort|cancel|close|show)\s*=/i.test(html)) {
    return 'HTML contains inline event handlers.'
  }
  if (/javascript\s*:|vbscript\s*:|data\s*:\s*text\/html/i.test(html)) return 'HTML contains an unsafe URL.'
  if (/(?:src|href|poster|srcset|action|formaction|xlink:href|ping|data)\s*=\s*["']\s*(?:https?:)?\/\//i.test(html)) {
    return 'HTML references an external resource.'
  }
  if (/url\(\s*["']?\s*(?:https?:)?\/\//i.test(html)) return 'HTML references an external resource.'
  if (/<\s*form\b[^>]*\b(?:action|method)\s*=/i.test(html)) {
    return 'HTML forms must not submit to an external action.'
  }
  if (/\bsrcdoc\s*=/i.test(html)) return 'HTML contains an embedded document.'
  return null
}

function validateCss(css: string): string | null {
  if (css.length > MAX_CSS_LENGTH) return 'CSS file is too large.'
  if (/@import\b/i.test(css)) return 'CSS must not import external styles.'
  if (/(?:expression|javascript\s*:|behavior\s*:|-moz-binding)\s*/i.test(css)) {
    return 'CSS contains an unsafe expression.'
  }
  if (/url\(\s*["']?\s*(?:(?:https?:)?\/\/|data\s*:\s*text\/html)/i.test(css)) {
    return 'CSS references an external resource.'
  }
  return null
}

function validateJs(js: string): string | null {
  if (js.length > MAX_JS_LENGTH) return 'JavaScript file is too large.'
  // Blocking dialogs (alert/confirm/prompt) are not rejected: they are
  // neutralized and replaced with a non-blocking inline toast at render time.
  const forbidden: Array<[RegExp, string]> = [
    [/\bfetch\s*\(/, 'network requests'],
    [/\bXMLHttpRequest\b/, 'network requests'],
    [/\bWebSocket\b/, 'network requests'],
    [/\bEventSource\b/, 'network requests'],
    [/\bsendBeacon\b/, 'network requests'],
    [/\bimportScripts\s*\(/, 'external scripts'],
    [/\bimport\s*\(/, 'dynamic imports'],
    [/\beval\s*\(/, 'dynamic code evaluation'],
    [/\bnew\s+Function\b/, 'dynamic code evaluation'],
    [/\bFunction\s*\(/, 'dynamic code evaluation'],
    [/\blocalStorage\b/, 'browser storage'],
    [/\bsessionStorage\b/, 'browser storage'],
    [/\bindexedDB\b/, 'browser storage'],
    [/\bdocument\.cookie\b/, 'cookies'],
    [/\b(?:window|self|globalThis)\s*(?:\.\s*(?:parent|top|opener)|\[\s*['"](?:parent|top|opener)['"]\s*\])/, 'parent window access'],
    [/\b(?:window|self|globalThis)\s*\.\s*(?:parent|top|opener)\b/, 'parent window access'],
    [/\b(?:parent|top|opener)\s*\.\s*(?:postMessage|document|location|frames|closed|name)\b/, 'parent window access'],
    [/\bpostMessage\b/, 'parent window access'],
    [/\bwindow\.open\s*\(/, 'popups'],
    [/\blocation\.(?:href|assign|replace|reload)\b/, 'page navigation'],
    [/\bdocument\.write\s*\(/, 'document rewriting'],
  ]
  for (const [pattern, label] of forbidden) {
    if (pattern.test(js)) return `JavaScript uses forbidden ${label}.`
  }
  return null
}

export function isSecurityViolationError(error: string): boolean {
  return (
    /^JavaScript uses forbidden /.test(error) ||
    /^HTML (?:contains|references) /.test(error) ||
    /^CSS (?:contains|references|must not) /.test(error)
  )
}

/** Replace simple direct dialog calls with the non-blocking toast helper. */
export function replaceBlockingDialogCalls(js: string): string {
  const callPattern = /(?<!\.)\b(?:window\.)?(?:alert|confirm|prompt)\s*\(/g
  let result = ''
  let cursor = 0
  let match: RegExpExecArray | null
  while ((match = callPattern.exec(js)) !== null) {
    const start = match.index
    const argStart = callPattern.lastIndex
    let depth = 1
    let inQuote = ''
    let end = -1
    for (let i = argStart; i < Math.min(js.length, argStart + 400); i += 1) {
      const ch = js[i]
      if (inQuote) {
        if (ch === '\\') { i += 1; continue }
        if (ch === inQuote) inQuote = ''
        continue
      }
      if (ch === '"' || ch === "'" || ch === '`') { inQuote = ch; continue }
      if (ch === '(') depth += 1
      else if (ch === ')') {
        depth -= 1
        if (depth === 0) { end = i; break }
      }
      if (ch === '\n') break
    }
    if (end === -1) continue
    const args = js.slice(argStart, end)
    if (/\b(?:alert|confirm|prompt)\s*\(/.test(args)) continue
    result += js.slice(cursor, start) + 'window.__arcorbitToast(' + args + ')'
    cursor = end + 1
    callPattern.lastIndex = cursor
  }
  return cursor === 0 ? js : result + js.slice(cursor)
}

/** Normalize generated JS so blocking dialogs are neutralized and replaced. */
export function neutralizeGeneratedJs(js: string): string {
  return PREVIEW_DIALOG_NEUTRALIZER + replaceBlockingDialogCalls(js)
}

type RgbColor = { r: number; g: number; b: number }

const NAMED_BLUE_COLORS = new Set([
  'aliceblue', 'blue', 'cornflowerblue', 'darkblue', 'darkslateblue', 'deepskyblue',
  'dodgerblue', 'lightblue', 'lightsteelblue', 'mediumblue', 'midnightblue', 'navy',
  'powderblue', 'royalblue', 'skyblue', 'slateblue', 'steelblue',
])

function parseColorToken(token: string): RgbColor | null {
  const value = token.trim().toLowerCase()
  if (!value || value === 'transparent' || value === 'currentcolor' || value === 'inherit') {
    return null
  }
  const hex = value.match(/^#([0-9a-f]{3,8})$/i)
  if (hex) {
    const digits = hex[1]
    const normalized = digits.length === 3 || digits.length === 4
      ? digits.split('').map((digit) => digit + digit).join('')
      : digits
    if (normalized.length !== 6 && normalized.length !== 8) return null
    return {
      r: Number.parseInt(normalized.slice(0, 2), 16),
      g: Number.parseInt(normalized.slice(2, 4), 16),
      b: Number.parseInt(normalized.slice(4, 6), 16),
    }
  }
  const rgb = value.match(/^rgba?\(\s*([^)]+)\)$/)
  if (rgb) {
    const parts = rgb[1].split(/[\s,/]+/).filter(Boolean)
    if (parts.length < 3) return null
    const channel = (part: string) => {
      const parsed = part.endsWith('%')
        ? (Number.parseFloat(part) / 100) * 255
        : Number.parseFloat(part)
      return Number.isFinite(parsed) ? Math.min(255, Math.max(0, parsed)) : null
    }
    const r = channel(parts[0])
    const g = channel(parts[1])
    const b = channel(parts[2])
    if (r === null || g === null || b === null) return null
    return { r, g, b }
  }
  const hsl = value.match(/^hsla?\(\s*([^)]+)\)$/)
  if (hsl) {
    const parts = hsl[1].split(/[\s,/]+/).filter(Boolean)
    if (parts.length < 3) return null
    const hueRaw = Number.parseFloat(parts[0])
    const sat = Number.parseFloat(parts[1]) / 100
    const light = Number.parseFloat(parts[2]) / 100
    if (![hueRaw, sat, light].every(Number.isFinite)) return null
    const hue = ((hueRaw % 360) + 360) % 360
    const chroma = (1 - Math.abs(2 * light - 1)) * sat
    const x = chroma * (1 - Math.abs(((hue / 60) % 2) - 1))
    const m = light - chroma / 2
    let r = 0
    let g = 0
    let b = 0
    if (hue < 60) [r, g, b] = [chroma, x, 0]
    else if (hue < 120) [r, g, b] = [x, chroma, 0]
    else if (hue < 180) [r, g, b] = [0, chroma, x]
    else if (hue < 240) [r, g, b] = [0, x, chroma]
    else if (hue < 300) [r, g, b] = [x, 0, chroma]
    else [r, g, b] = [chroma, 0, x]
    return {
      r: Math.round((r + m) * 255),
      g: Math.round((g + m) * 255),
      b: Math.round((b + m) * 255),
    }
  }
  if (NAMED_BLUE_COLORS.has(value)) {
    if (value === 'navy') return { r: 0, g: 0, b: 128 }
    if (value === 'darkblue' || value === 'mediumblue') return { r: 0, g: 0, b: 205 }
    if (value === 'midnightblue') return { r: 25, g: 25, b: 112 }
    if (value === 'royalblue') return { r: 65, g: 105, b: 225 }
    if (value === 'dodgerblue') return { r: 30, g: 144, b: 255 }
    if (value === 'steelblue') return { r: 70, g: 130, b: 180 }
    if (value === 'slateblue') return { r: 106, g: 90, b: 205 }
    if (value === 'darkslateblue') return { r: 72, g: 61, b: 139 }
    if (value === 'skyblue' || value === 'deepskyblue') return { r: 135, g: 206, b: 235 }
    if (value === 'lightblue' || value === 'lightsteelblue' || value === 'powderblue' || value === 'aliceblue') {
      return { r: 173, g: 216, b: 230 }
    }
    if (value === 'cornflowerblue') return { r: 100, g: 149, b: 237 }
    return { r: 0, g: 0, b: 255 }
  }
  return null
}

function isBlueFamily(color: RgbColor): boolean {
  const r = color.r / 255
  const g = color.g / 255
  const b = color.b / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const delta = max - min
  const light = (max + min) / 2
  if (delta === 0) return false
  const saturation = delta / (1 - Math.abs(2 * light - 1))
  let hue = 0
  if (max === r) hue = 60 * (((g - b) / delta) % 6)
  else if (max === g) hue = 60 * ((b - r) / delta + 2)
  else hue = 60 * ((r - g) / delta + 4)
  if (hue < 0) hue += 360
  return hue >= 195 && hue <= 250 && saturation >= 0.18 && light >= 0.03 && light <= 0.96
}

function collectBackgroundColors(css: string, html: string): RgbColor[] {
  const customProperties = new Map<string, string>()
  for (const match of css.matchAll(/(--[\w-]+)\s*:\s*([^;}{]+)/g)) {
    if (!customProperties.has(match[1])) customProperties.set(match[1], match[2].trim())
  }
  const declarations: string[] = []
  for (const match of css.matchAll(/(?:^|[;{])\s*background(?:-color)?\s*:\s*([^;}{]+)/gi)) {
    declarations.push(match[1])
  }
  for (const match of html.matchAll(/style\s*=\s*["']([^"']*)["']/gi)) {
    for (const declaration of match[1].matchAll(/(?:^|;)\s*background(?:-color)?\s*:\s*([^;]+)/gi)) {
      declarations.push(declaration[1])
    }
  }
  const colors: RgbColor[] = []
  const tokenPattern = /#[0-9a-f]{3,8}\b|rgba?\([^)]*\)|hsla?\([^)]*\)|\b[a-z]+\b/gi
  for (const declaration of declarations) {
    let resolved = declaration.replace(/!important/gi, ' ').trim()
    if (!resolved || /^(?:none|transparent|inherit|initial|unset)\b/i.test(resolved)) continue
    for (let pass = 0; pass < 3; pass += 1) {
      resolved = resolved.replace(
        /var\(\s*(--[\w-]+)\s*(?:,\s*([^)]+))?\)/gi,
        (_full, name: string, fallback: string | undefined) =>
          customProperties.get(name) ?? fallback ?? '',
      )
    }
    if (/var\(/i.test(resolved)) continue
    for (const token of resolved.match(tokenPattern) ?? []) {
      const lower = token.toLowerCase()
      if (lower === 'background' || lower === 'linear' || lower === 'radial' || lower === 'gradient' || lower === 'to' || lower === 'top' || lower === 'bottom' || lower === 'left' || lower === 'right' || lower === 'center' || lower === 'at' || lower === 'deg' || lower === 'solid') {
        continue
      }
      const color = parseColorToken(token)
      if (color) colors.push(color)
    }
  }
  return colors
}

function countViews(pages: string[], html: string, js: string): number {
  const markers = new Set<string>()
  for (const source of [html, js]) {
    for (const match of source.matchAll(/\bdata-(?:view|page|screen|route)\s*=\s*["']([^"']{1,80})["']/gi)) {
      markers.add(`data:${match[1].trim().toLowerCase()}`)
    }
    for (const match of source.matchAll(/\bid\s*=\s*["']([a-z][\w-]*(?:view|page|screen)[\w-]*)["']/gi)) {
      markers.add(`id:${match[1].toLowerCase()}`)
    }
  }
  return Math.max(pages.length, markers.size)
}

function countContentItems(html: string, js: string): number {
  const withoutChrome = html
    .replace(/<nav\b[\s\S]*?<\/nav>/gi, ' ')
    .replace(/<header\b[\s\S]*?<\/header>/gi, ' ')
    .replace(/<footer\b[\s\S]*?<\/footer>/gi, ' ')
  const articleCount = (withoutChrome.match(/<article\b/gi) ?? []).length
  const listCount = (withoutChrome.match(/<li\b/gi) ?? []).length
  const classPattern = /\bclass\s*=\s*["'][^"']*\b(?:card|item|tile|product|dish|service|project|post|plan|listing|result|record|course|offer|testimonial|review)\b[^"']*["']/gi
  const classCount = (withoutChrome.match(classPattern) ?? []).length
  let jsItems = 0
  for (const arrayMatch of js.matchAll(/\[[\s\S]{20,20000}?\]/g)) {
    const objects = arrayMatch[0].match(/\{[^{}]{10,1200}\}/g) ?? []
    let eligible = 0
    for (const object of objects) {
      const hasLabel = /\b(?:name|title|label|dish|product|service|project|author|customer)\s*:/i.test(object)
      const hasDetail = /\b(?:price|description|desc|summary|category|role|duration|rating|date|status|details|subtitle|tag|tags|time|location|calories|level|plan|features|image|svg|icon)\s*:/i.test(object)
      if (hasLabel && hasDetail) eligible += 1
    }
    if (eligible > jsItems) jsItems = eligible
  }
  return Math.max(articleCount, listCount, classCount, jsItems)
}

function qualityGateError(
  pages: string[],
  html: string,
  css: string,
  js: string,
): string | null {
  if (countViews(pages, html, js) < 3) {
    return 'Quality check failed: the prototype needs at least 3 distinct working views listed in "pages" and implemented in the files.'
  }
  if (countContentItems(html, js) < 4) {
    return 'Quality check failed: the prototype needs at least 4 distinct, realistic content items (cards, listings, dishes, services, projects or plans).'
  }
  if (!/<svg\b/i.test(`${html}\n${js}`)) {
    return 'Quality check failed: the prototype needs at least one inline <svg> element with domain-specific artwork.'
  }
  const backgrounds = collectBackgroundColors(css, html)
  if (backgrounds.length > 0 && backgrounds.every(isBlueFamily)) {
    return 'Quality check failed: all detected background colors are default blue or navy tones. Use a neutral non-blue base with a distinct accent palette.'
  }
  return null
}

export function parseGeneratedProject(rawText: string): GeneratedProjectResult {
  let parsed: unknown
  try {
    parsed = JSON.parse(stripCodeFence(rawText))
  } catch {
    return { ok: false, error: 'The generated response was not valid JSON.' }
  }

  const validated = generatedProjectSchema.safeParse(parsed)
  if (!validated.success) {
    const firstIssue = validated.error.issues[0]
    const issuePath = firstIssue?.path?.length ? `${firstIssue.path.join('.')}: ` : ''
    return {
      ok: false,
      error: `The generated response did not match the required schema (${issuePath}${firstIssue?.message ?? 'invalid output'}).`.slice(0, 240),
    }
  }

  const data = validated.data
  const title = sanitizeText(data.title, 120)
  const tagline = sanitizeText(data.tagline, 240)
  const summary = sanitizeText(data.summary, 2000)
  const changeSummary = sanitizeText(data.changeSummary, 1000)
  if (!title || !tagline || !summary) {
    return { ok: false, error: 'The generated project metadata is incomplete.' }
  }

  const pages: string[] = []
  for (const page of data.pages) {
    const cleanPage = sanitizeText(page, 80)
    if (cleanPage && !pages.includes(cleanPage)) pages.push(cleanPage)
    if (pages.length >= 12) break
  }
  if (pages.length === 0) pages.push('Home')

  const design = {
    primary: data.design.primary,
    secondary: data.design.secondary,
    accent: data.design.accent,
    mood: sanitizeText(data.design.mood, 60) || 'modern',
  }

  const html = data.files.html
  const css = data.files.css
  const js = data.files.js
  const totalBytes = new TextEncoder().encode(`${html}${css}${js}`).length
  if (totalBytes > MAX_TOTAL_BYTES) {
    return { ok: false, error: 'The generated project is too large.' }
  }

  const htmlError = validateHtml(html)
  if (htmlError) return { ok: false, error: htmlError }
  const cssError = validateCss(css)
  if (cssError) return { ok: false, error: cssError }
  const jsError = validateJs(js)
  if (jsError) return { ok: false, error: jsError }

  const qualityError = qualityGateError(pages, html, css, js)
  if (qualityError) return { ok: false, error: qualityError }

  const language = data.language ?? (ARABIC_PATTERN.test(`${title} ${tagline} ${summary}`) ? 'ar' : 'en')

  return {
    ok: true,
    value: {
      analysis: { language, title, tagline, summary, pages, design },
      files: [
        { path: 'index.html', language: 'html', content: html },
        { path: 'styles.css', language: 'css', content: css },
        { path: 'app.js', language: 'js', content: js },
      ],
      changeSummary,
    },
  }
}

export function filesToBundle(files: PreviewFile[]) {
  return {
    html: files.find((file) => file.path === 'index.html')?.content ?? '',
    css: files.find((file) => file.path === 'styles.css')?.content ?? '',
    js: files.find((file) => file.path === 'app.js')?.content ?? '',
  }
}
