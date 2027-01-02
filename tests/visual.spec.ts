import { mkdir } from 'node:fs/promises'
import path from 'node:path'

import { expect, test, type Page } from '@playwright/test'

const ROUTES = [
  { name: 'home', path: '/' },
  { name: 'services', path: '/services' },
  { name: 'start', path: '/start' },
  { name: 'blog', path: '/blog' },
  { name: 'terms', path: '/terms' },
  { name: 'privacy', path: '/privacy' },
  { name: 'not-found', path: '/this-route-does-not-exist' },
  { name: 'portal-login', path: '/portal/login' },
  { name: 'admin-login', path: '/admin/login' },
] as const

const THEMES = ['dark', 'light'] as const
const LANGUAGES = ['ar', 'en'] as const
type Theme = (typeof THEMES)[number]
type Language = (typeof LANGUAGES)[number]

const SCREENSHOT_DIR = path.resolve('test-results/visual')
const AXE_PATH = path.resolve('node_modules/axe-core/axe.min.js')

const screenshotPaths: string[] = []

interface AxeResult {
  violations: Array<{
    id: string
    impact?: string
    nodes: Array<{ target: string[]; failureSummary?: string }>
  }>
}

declare global {
  interface Window {
    axe?: { run: (context: Document, options: unknown) => Promise<AxeResult> }
  }
}

function isExpectedConsoleError(text: string): boolean {
  // Third-party scripts and backend endpoints are unavailable in local preview.
  return (
    /challenges\.cloudflare\.com|Turnstile|supabase|Failed to load resource|net::ERR_|favicon|chrome-extension/i.test(text) &&
    !/TypeError|ReferenceError|SyntaxError/i.test(text)
  )
}

async function openRoute(page: Page, route: string, language: Language, theme: Theme): Promise<string[]> {
  const errors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') {
      const text = message.text()
      if (!isExpectedConsoleError(text)) errors.push(text)
    }
  })
  page.on('pageerror', (error) => {
    errors.push(String(error.message || error))
  })

  await page.addInitScript(
    ({ theme: initialTheme, language: initialLanguage }) => {
      try {
        window.localStorage.setItem('arcorbit-theme', initialTheme)
        window.localStorage.setItem('arcorbit-lang', initialLanguage)
      } catch {
        // Storage may be unavailable; query parameters still select both.
      }
    },
    { theme, language },
  )

  const separator = route.includes('?') ? '&' : '?'
  await page.goto(`${route}${separator}lang=${language}`, { waitUntil: 'networkidle' })
  await expect(page.locator('#root')).not.toBeEmpty()
  await expect(page.locator('html')).toHaveAttribute('lang', language)
  await expect(page.locator('html')).toHaveClass(new RegExp(`\\b${theme}\\b`))
  await page.waitForTimeout(250)
  return errors
}

async function assertNoHorizontalOverflow(page: Page, label: string) {
  const widths = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    client: document.documentElement.clientWidth,
  }))
  expect(widths.scroll, `horizontal overflow on ${label}`).toBeLessThanOrEqual(widths.client + 1)
}

async function assertControls(page: Page, label: string) {
  const themeToggle = page.getByTestId('theme-toggle')
  const languageSwitch = page.getByTestId('language-switch')
  for (const [name, control] of [['theme', themeToggle], ['language', languageSwitch]] as const) {
    await expect(control, `${name} control missing on ${label}`).toBeVisible()
    const box = await control.boundingBox()
    expect(box && box.width > 0 && box.height > 0, `${name} control not clickable on ${label}`).toBeTruthy()
    const ariaLabel = await control.getAttribute('aria-label')
    expect(ariaLabel?.trim(), `${name} control has no accessible label on ${label}`).toBeTruthy()
  }
}

async function getColorContrastViolations(page: Page): Promise<AxeResult> {
  await page.addScriptTag({ path: AXE_PATH })
  return page.evaluate(() =>
    window.axe!.run(document, {
      runOnly: { type: 'rule', values: ['color-contrast'] },
      resultTypes: ['violations'],
    }),
  )
}

const buttonCheckScript = () => {
  type Rgba = [number, number, number, number]
  const parse = (value: string): Rgba => {
    const match = value.match(/rgba?\(([^)]+)\)/)
    if (!match) return [0, 0, 0, 0]
    const parts = match[1].split(/[,/\s]+/).filter(Boolean).map(Number)
    return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0, parts[3] ?? 1]
  }
  const composite = (fg: Rgba, bg: Rgba): Rgba => {
    const alpha = fg[3]
    return [
      fg[0] * alpha + bg[0] * (1 - alpha),
      fg[1] * alpha + bg[1] * (1 - alpha),
      fg[2] * alpha + bg[2] * (1 - alpha),
      1,
    ]
  }
  const luminance = (rgb: Rgba): number => {
    const [r, g, b] = rgb.map((v) => {
      const c = v / 255
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const ratio = (a: Rgba, b: Rgba): number => {
    const l1 = luminance(a)
    const l2 = luminance(b)
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
  }
  const backgroundOf = (element: Element): Rgba => {
    const layers: Rgba[] = []
    let current: Element | null = element
    while (current) {
      const color = parse(getComputedStyle(current).backgroundColor)
      if (color[3] > 0) layers.push(color)
      current = current.parentElement
    }
    let result: Rgba = [255, 255, 255, 1]
    for (let i = layers.length - 1; i >= 0; i--) result = composite(layers[i], result)
    return result
  }
  const visibleText = (element: Element): string => {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
    let text = ''
    let node = walker.nextNode()
    while (node) {
      const parent = node.parentElement
      if (
        parent &&
        !parent.closest('[aria-hidden="true"]') &&
        getComputedStyle(parent).visibility !== 'hidden' &&
        getComputedStyle(parent).display !== 'none'
      ) {
        text += node.textContent ?? ''
      }
      node = walker.nextNode()
    }
    return text.replace(/\s+/g, ' ').trim()
  }

  const violations: Array<{ text: string; ratio: number }> = []
  const buttons = Array.from(document.querySelectorAll('button, [role="button"]'))
  for (const button of buttons) {
    const style = getComputedStyle(button)
    if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) continue
    const box = button.getBoundingClientRect()
    if (box.width === 0 || box.height === 0) continue
    const text = button.innerText.replace(/\s+/g, ' ').trim()
    const accessibleText = visibleText(button) || text
    if (!accessibleText) {
      violations.push({ text: '<empty label>', ratio: 0 })
      continue
    }
    const foreground = parse(style.color)
    const background = backgroundOf(button)
    const contrast = ratio(composite(foreground, background), background)
    if (contrast < 4.5) {
      violations.push({ text: accessibleText.slice(0, 60), ratio: Number(contrast.toFixed(2)) })
    }
  }
  return { violations }
}

test.describe('visual regression', () => {
  test.beforeAll(async () => {
    await mkdir(SCREENSHOT_DIR, { recursive: true })
  })

  test.afterAll(async () => {
    console.log(`Screenshots (${screenshotPaths.length}):`)
    for (const screenshot of screenshotPaths) console.log(`  ${screenshot}`)
  })

  for (const theme of THEMES) {
    for (const language of LANGUAGES) {
      for (const route of ROUTES) {
        test(`${route.name} | ${theme} | ${language}`, async ({ page }, testInfo) => {
          const label = `${route.name} ${theme} ${language} ${testInfo.project.name}`
          const consoleErrors = await openRoute(page, route.path, language, theme)

          if (route.name === 'portal-login') {
            await expect(page.locator('.orbit-auth-card-shell'), `login card visible on ${label}`).toBeVisible()
            await expect(page.locator('.orbit-auth-legal-note'), `login footer links visible on ${label}`).toBeVisible()
          } else if (route.name !== 'admin-login') {
            await expect(page.locator('.site-footer'), `footer visible on ${label}`).toBeVisible()
          }

          await assertNoHorizontalOverflow(page, label)
          await assertControls(page, label)

          const axe = await getColorContrastViolations(page)
          expect(
            axe.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target.join(' ')) })),
            `axe color-contrast violations on ${label}`,
          ).toEqual([])

          const buttons = await page.evaluate(buttonCheckScript)
          expect(buttons.violations, `button label/contrast violations on ${label}`).toEqual([])

          expect(consoleErrors, `console errors on ${label}`).toEqual([])

          const viewport = page.viewportSize()
          const fileName = `${route.name}-${language}-${theme}-${viewport?.width ?? 0}x${viewport?.height ?? 0}.png`
          const screenshotPath = path.join(SCREENSHOT_DIR, fileName)
          await page.screenshot({ path: screenshotPath, fullPage: true })
          screenshotPaths.push(screenshotPath)
        })
      }
    }
  }
})
