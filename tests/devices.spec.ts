import { expect, test, type Page } from '@playwright/test'

const PUBLIC_ROUTES = [
  '/',
  '/services',
  '/portfolio',
  '/process',
  '/about',
  '/blog',
  '/start',
  '/privacy',
  '/terms',
  '/sitemap',
]

const LANGS = ['en', 'ar'] as const

function isDesktopProject(): boolean {
  return test.info().project.name.startsWith('desktop')
}

async function open(page: Page, route: string, language: 'en' | 'ar'): Promise<void> {
  const separator = route.includes('?') ? '&' : '?'
  await page.goto(`${route}${separator}lang=${language}`, { waitUntil: 'domcontentloaded' })
  await expect(page.locator('main').first()).toBeVisible()
}

async function collectIssues(page: Page) {
  const consoleErrors: string[] = []
  const failedRequests: string[] = []

  page.on('console', (msg) => {
    if (msg.type() === 'error' || msg.type() === 'warning') {
      const text = msg.text()
      // Ignore expected/benign messages.
      if (/favicon|third-party|googletagmanager|chrome-extension/i.test(text)) return
      // Supabase fallback/network errors are handled by app in environments without backend.
      if (/supabase|Failed to load resource|net::ERR_/i.test(text) && !/TypeError|ReferenceError|SyntaxError/.test(text)) return
      if (msg.type() === 'warning') return
      consoleErrors.push(text)
    }
  })
  page.on('pageerror', (err) => {
    consoleErrors.push(String(err.message || err))
  })
  page.on('requestfailed', (req) => {
    const url = req.url()
    const failure = req.failure()?.errorText ?? ''
    if (/ERR_ABORTED/i.test(failure)) return
    // Allow external/backend calls to fail gracefully in local preview; same-origin assets must not fail.
    const sameOrigin = url.startsWith('http://127.0.0.1') || url.startsWith('http://localhost')
    if (sameOrigin) failedRequests.push(`${failure} ${url}`)
  })

  return { consoleErrors, failedRequests }
}

async function assertNoOverflow(page: Page, route: string) {
  const widths = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    client: document.documentElement.clientWidth,
  }))
  expect(widths.scroll, `${route} should not scroll sideways`).toBeLessThanOrEqual(widths.client + 2)
}

async function assertNoTinyText(page: Page, route: string) {
  const tooSmall = await page.evaluate(() => {
    const bad: string[] = []
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    while (walker.nextNode()) {
      const node = walker.currentNode as Text
      const text = (node.textContent || '').trim()
      if (!text) continue
      const el = node.parentElement
      if (!el) continue
      const style = window.getComputedStyle(el)
      if (style.display === 'none' || style.visibility === 'hidden') continue
      if (Number.parseFloat(style.opacity) === 0) continue
      const rect = el.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) continue
      // Skip icon/symbol-only glyphs
      if (text.length <= 1 && !/\p{L}|\p{N}/u.test(text)) continue
      const size = Number.parseFloat(style.fontSize)
      if (size < 12) bad.push(`${size.toFixed(1)}px:${text.slice(0, 30)}`)
      if (bad.length > 8) break
    }
    return bad
  })
  expect(tooSmall, `${route} has text smaller than 12px: ${tooSmall.join(' | ')}`).toEqual([])
}

async function assertNoFixedOverlap(page: Page, route: string) {
  const issue = await page.evaluate(() => {
    const fixed = Array.from(document.querySelectorAll('body *')).filter((el) => {
      const s = window.getComputedStyle(el)
      if (!(s.position === 'fixed' || s.position === 'sticky')) return false
      if (s.pointerEvents === 'none') return false
      const z = Number.parseInt(s.zIndex || '0', 10)
      if (!Number.isNaN(z) && z < 0) return false
      const r = (el as HTMLElement).getBoundingClientRect()
      return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && Number.parseFloat(s.opacity) > 0
    }) as HTMLElement[]
    for (const el of fixed) {
      const r = el.getBoundingClientRect()
      const covers = r.width >= window.innerWidth * 0.85 && r.height >= window.innerHeight * 0.6
      const topBar = r.top <= 1 && r.height <= 160
      const bottomBar = r.bottom >= window.innerHeight - 2 && r.height <= 180
      if (covers && !topBar && !bottomBar) {
        const label = el.getAttribute('aria-label') || el.id || el.className?.toString().slice(0, 40) || el.tagName
        return `large fixed element covers viewport: ${label}`
      }
    }
    return ''
  })
  expect(issue, `${route} has overlapping fixed element`).toBe('')
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    try {
      window.sessionStorage.setItem('arcorbit-intro-seen', 'true')
      window.localStorage.setItem('arcorbit-cookie-notice', 'seen')
    } catch {
      // ignore
    }
  })
})

test('public routes have no overflow/console errors/failed requests/tiny text/fixed overlap', async ({ page }) => {
  test.setTimeout(240_000)
  for (const lang of LANGS) {
    for (const route of PUBLIC_ROUTES) {
      const { consoleErrors, failedRequests } = await collectIssues(page)
      await open(page, route, lang)
      await page.waitForTimeout(100)
      await assertNoOverflow(page, `${lang}${route}`)
      await assertNoTinyText(page, `${lang}${route}`)
      await assertNoFixedOverlap(page, `${lang}${route}`)
      expect(consoleErrors, `${lang}${route} console/page errors`).toEqual([])
      expect(failedRequests, `${lang}${route} failed same-origin requests`).toEqual([])
      page.removeAllListeners('console')
      page.removeAllListeners('pageerror')
      page.removeAllListeners('requestfailed')
    }
  }
})

test('sitemap page keeps five groups and a three-group footer', async ({ page }) => {
  for (const lang of LANGS) {
    await open(page, '/sitemap', lang)
    await expect(page.locator('main h2')).toHaveCount(5)
    await expect(page.locator('footer h2')).toHaveCount(3)
    await expect(page.locator('script[data-breadcrumb-schema]')).toHaveCount(1)
    const bottomBar = (await page.locator('footer > div > div').last().innerText()).trim()
    expect(bottomBar).toMatch(/^©\s*[0-9٠-٩]{4}/)
    expect(bottomBar.split('\n')).toHaveLength(1)
  }
})

test.describe('mobile navigation gate', () => {
  test.skip(() => isDesktopProject(), 'Mobile navigation appears below the desktop breakpoint.')
  test('opens, traps focus, exposes controls and closes by Escape and swipe', async ({ page }) => {
    for (const lang of LANGS) {
      const arabic = lang === 'ar'
      await open(page, '/', lang)
      await page.getByRole('button', { name: arabic ? 'فتح القائمة' : 'Open menu' }).click()
      const dialog = page.getByRole('dialog')
      await expect(dialog).toBeVisible()
      await expect(dialog.locator('nav a')).toHaveCount(6)
      await expect(dialog.getByText(/^0[1-6]$/)).toHaveCount(6)
      const labels = await dialog.locator('button[aria-label]').evaluateAll((items) => items.map((item) => item.getAttribute('aria-label') ?? ''))
      expect(labels.some((label) => /theme|المظهر|الوضع/i.test(label))).toBe(true)
      expect(labels.some((label) => /Arabic|English|العربية|الإنجليزية/i.test(label))).toBe(true)
      await dialog.locator('button[aria-label]').first().focus()
      for (let index = 0; index < 8; index += 1) {
        await page.keyboard.press('Tab')
        const trapped = await dialog.evaluate((element) => element.contains(document.activeElement))
        expect(trapped).toBe(true)
      }
      await page.keyboard.press('Escape')
      await expect(dialog).toBeHidden()
      await page.getByRole('button', { name: arabic ? 'فتح القائمة' : 'Open menu' }).click()
      await expect(dialog).toBeVisible()
      await dialog.evaluate((element) => {
        const start = new Touch({ identifier: 1, target: element, clientX: 320, clientY: 400 })
        const end = new Touch({ identifier: 1, target: element, clientX: 120, clientY: 400 })
        element.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches: [start], changedTouches: [start] }))
        element.dispatchEvent(new TouchEvent('touchend', { bubbles: true, touches: [], changedTouches: [end] }))
      })
      await expect(dialog).toBeHidden()
    }
  })
})

test.describe('desktop services menu', () => {
  test.skip(() => !isDesktopProject(), 'The mega menu is desktop-only.')
  test('is keyboard operable and lists all six services', async ({ page }) => {
    await open(page, '/', 'en')
    const trigger = page.getByRole('button', { name: 'Services', exact: true })
    await trigger.focus()
    await page.keyboard.press('Enter')
    const menu = page.locator('#services-mega-menu')
    await expect(menu).toBeVisible()
    await expect(menu.locator('nav a')).toHaveCount(6)
    await trigger.focus()
    await page.keyboard.press('Tab')
    const focusInsideMenu = await menu.evaluate((element) => element.contains(document.activeElement))
    expect(focusInsideMenu).toBe(true)
    await page.keyboard.press('Escape')
    await expect(menu).toBeHidden()
  })
})

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' })
  test('keeps the technology marquee static and the custom cursor off', async ({ page }) => {
    await open(page, '/', 'en')
    const track = page.locator('.technology-marquee-track')
    await expect(track).toBeVisible()
    await expect(track).toHaveCSS('animation-name', 'none')
    await expect(track).toHaveCSS('transform', 'none')
    expect(await page.evaluate(() => document.body.classList.contains('arcorbit-custom-cursor-enabled'))).toBe(false)
  })
})

test.describe('resilience simulations', () => {
  test.skip(() => !isDesktopProject(), 'Resilience simulations run once on desktop.')

  test('shows a friendly screen when a lazy route chunk fails', async ({ page }) => {
    await page.route('**/assets/sitemap-*.js', (route) => route.abort('failed'))
    await open(page, '/', 'en')
    await page.locator('footer a[href="/sitemap"]').click()
    await expect(page.getByText('Something went wrong.')).toBeVisible({ timeout: 20_000 })
    await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
    const body = await page.locator('body').innerText()
    expect(body).not.toContain('Failed to fetch dynamically imported module')
    expect(body).not.toContain('/assets/')
    expect(body).not.toContain('ChunkLoadError')
  })

  test('shows offline and generic error notices without leaking details', async ({ page }) => {
    await open(page, '/', 'en')
    await page.context().setOffline(true)
    await expect(page.getByRole('status').getByText('You are offline. Some features may be unavailable.')).toBeVisible()
    await page.evaluate(() => {
      void Promise.reject(new Error('PRIVATE_REJECTION_VALUE /src/pages/home.tsx'))
      window.setTimeout(() => { throw new Error('PRIVATE_RENDER_VALUE /src/App.tsx') }, 0)
    })
    await expect(page.getByText('A temporary issue occurred').first()).toBeVisible()
    const body = await page.locator('body').innerText()
    expect(body).not.toContain('PRIVATE_REJECTION_VALUE')
    expect(body).not.toContain('PRIVATE_RENDER_VALUE')
    expect(body).not.toContain('/src/')
    await page.context().setOffline(false)
  })

  test('uses seed content when public content requests fail', async ({ page }) => {
    await page.route('**/rest/v1/**', (route) => route.abort('failed'))
    await open(page, '/portfolio', 'en')
    await expect(page.getByText('Some content may not be up to date.')).toBeVisible()
    await expect(page.getByText('Creative Portfolio').first()).toBeVisible()
  })

  test('uses seed content when no published rows are returned', async ({ page }) => {
    await page.route('**/rest/v1/blog_posts*', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }))
    await open(page, '/blog', 'en')
    await expect(page.getByText('Some content may not be up to date.')).toBeVisible()
  })

  test('marks private status screens as non-indexable', async ({ page }) => {
    for (const route of ['/403', '/500', '/maintenance']) {
      await open(page, route, 'en')
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow')
    }
  })
})
