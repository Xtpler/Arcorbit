import { writeFile } from 'node:fs/promises'
import { loadEnv } from 'vite'

const viteEnv = loadEnv('production', process.cwd(), 'VITE_')
const configuredUrl = viteEnv.VITE_SITE_URL?.trim()
const siteUrl = configuredUrl || 'https://quantumgate.dev'

let origin
try {
  const parsedUrl = new URL(siteUrl)
  if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
    throw new Error('URL must use http or https')
  }
  origin = parsedUrl.origin
} catch (error) {
  throw new Error(
    `VITE_SITE_URL must be a valid absolute URL. Received "${siteUrl}".`,
    { cause: error },
  )
}

const routes = [
  '/',
  '/services',
  '/portfolio',
  '/process',
  '/start',
  '/about',
  '/blog',
  '/privacy',
  '/terms',
]
const languages = ['en', 'ar']
const escapeXml = (value) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
const entries = routes.flatMap((route) =>
  languages.map((language) => {
    const url = new URL(route, origin)
    url.searchParams.set('lang', language)
    const alternates = languages
      .map((alternate) => {
        const alternateUrl = new URL(route, origin)
        alternateUrl.searchParams.set('lang', alternate)
        return `    <xhtml:link rel="alternate" hreflang="${alternate}" href="${escapeXml(alternateUrl.toString())}" />`
      })
      .join('\n')
    return `  <url>\n    <loc>${escapeXml(url.toString())}</loc>\n${alternates}\n    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(new URL(route, origin).toString())}" />\n  </url>`
  }),
)
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${entries.join('\n')}\n</urlset>\n`
const robots = `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /portal\nSitemap: ${origin}/sitemap.xml\n`

await Promise.all([
  writeFile(new URL('../public/sitemap.xml', import.meta.url), sitemap),
  writeFile(new URL('../public/robots.txt', import.meta.url), robots),
])
