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
const MAX_TOTAL_LENGTH = 165_000
const COLOR_PATTERN = /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i
const ARABIC_PATTERN = /[\u0600-\u06ff]/

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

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

function readColor(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback
  const trimmed = value.trim()
  return COLOR_PATTERN.test(trimmed) ? trimmed : fallback
}

function validateHtml(html: string): string | null {
  if (html.length > MAX_HTML_LENGTH) return 'HTML file is too large.'
  const forbiddenTags = /<\s*\/?\s*(?:script|style|link|meta|base|iframe|object|embed|frame|frameset)\b/i
  if (forbiddenTags.test(html)) return 'HTML contains a forbidden tag.'
  if (/\son(?:click|dblclick|change|input|submit|reset|load|unload|error|focus|blur|keydown|keyup|keypress|mouse\w+|pointer\w+|touch\w+|drag\w*|drop|scroll|wheel|toggle|animation\w+|transition\w+|select|play|pause|ended|contextmenu|copy|cut|paste|before\w+|after\w+|resize|hashchange|popstate|storage|message|invalid|ratechange|volumechange|waiting|playing|stalled|suspend|seeking|seeked|timeupdate|durationchange|loaded\w+|canplay\w*|progress|abort|cancel|close|show)\s*=/i.test(html)) {
    return 'HTML contains inline event handlers.'
  }
  if (/javascript\s*:|vbscript\s*:|data\s*:\s*text\/html/i.test(html)) return 'HTML contains an unsafe URL.'
  if (/(?:src|href|poster|srcset|action)\s*=\s*["']\s*(?:https?:)?\/\//i.test(html)) {
    return 'HTML references an external resource.'
  }
  if (/url\(\s*["']?\s*(?:https?:)?\/\//i.test(html)) return 'HTML references an external resource.'
  if (/<\s*form\b[^>]*\baction\s*=/i.test(html)) return 'HTML forms must not submit to an external action.'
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
    [/\bwindow\.(?:top|parent|opener)\b/, 'parent window access'],
    [/\bwindow\.open\s*\(/, 'popups'],
    [/\b(?:alert|confirm|prompt)\s*\(/, 'blocking dialogs'],
    [/\blocation\.(?:href|assign|replace|reload)\b/, 'page navigation'],
    [/\bdocument\.write\s*\(/, 'document rewriting'],
  ]
  for (const [pattern, label] of forbidden) {
    if (pattern.test(js)) return `JavaScript uses forbidden ${label}.`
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
  if (!isRecord(parsed)) {
    return { ok: false, error: 'The generated response must be a JSON object.' }
  }

  const title = sanitizeText(parsed.title, 120)
  const tagline = sanitizeText(parsed.tagline, 240)
  const summary = sanitizeText(parsed.summary, 2000)
  const changeSummary = sanitizeText(parsed.changeSummary, 1000)
  if (!title || !tagline || !summary) {
    return { ok: false, error: 'The generated project metadata is incomplete.' }
  }

  const rawPages = Array.isArray(parsed.pages) ? parsed.pages : []
  const pages: string[] = []
  for (const page of rawPages) {
    const cleanPage = sanitizeText(page, 80)
    if (cleanPage && !pages.includes(cleanPage)) pages.push(cleanPage)
    if (pages.length >= 12) break
  }
  if (pages.length === 0) pages.push('Home')

  const designRaw = isRecord(parsed.design) ? parsed.design : {}
  const design = {
    primary: readColor(designRaw.primary, '#7c3aed'),
    secondary: readColor(designRaw.secondary, '#111827'),
    accent: readColor(designRaw.accent, '#22d3ee'),
    mood: sanitizeText(designRaw.mood, 60) || 'modern',
  }

  const filesRaw = isRecord(parsed.files) ? parsed.files : {}
  const html = typeof filesRaw.html === 'string' ? filesRaw.html.trim() : ''
  const css = typeof filesRaw.css === 'string' ? filesRaw.css.trim() : ''
  const js = typeof filesRaw.js === 'string' ? filesRaw.js.trim() : ''
  if (html.length < 40 || css.length < 20 || js.length < 80) {
    return { ok: false, error: 'The generated project files are incomplete.' }
  }
  if (html.length + css.length + js.length > MAX_TOTAL_LENGTH) {
    return { ok: false, error: 'The generated project is too large.' }
  }

  const htmlError = validateHtml(html)
  if (htmlError) return { ok: false, error: htmlError }
  const cssError = validateCss(css)
  if (cssError) return { ok: false, error: cssError }
  const jsError = validateJs(js)
  if (jsError) return { ok: false, error: jsError }

  const language = parsed.language === 'ar' || parsed.language === 'en'
    ? parsed.language
    : (ARABIC_PATTERN.test(`${title} ${tagline} ${summary}`) ? 'ar' : 'en')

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
