import { readFile, stat, writeFile } from 'node:fs/promises'
import { loadEnv } from 'vite'

const viteEnv = loadEnv('production', process.cwd(), 'VITE_')
const configuredUrl = viteEnv.VITE_SITE_URL?.trim()
const siteUrl = configuredUrl || 'https://arcorbit.dev'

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

const languages = ['en', 'ar']
const staticRoutes = [
  { path: '/', changefreq: 'weekly', priority: '1.0' },
  { path: '/services', changefreq: 'monthly', priority: '0.8' },
  { path: '/portfolio', changefreq: 'weekly', priority: '0.7' },
  { path: '/process', changefreq: 'monthly', priority: '0.7' },
  { path: '/start', changefreq: 'monthly', priority: '0.8' },
  { path: '/about', changefreq: 'monthly', priority: '0.6' },
  { path: '/blog', changefreq: 'weekly', priority: '0.7' },
  { path: '/privacy', changefreq: 'yearly', priority: '0.3' },
  { path: '/terms', changefreq: 'yearly', priority: '0.3' },
  { path: '/sitemap', changefreq: 'monthly', priority: '0.5' },
]

const blogFallbackUrl = new URL('../src/data/fallback/blog-posts.ts', import.meta.url)
const contentFallbackUrl = new URL('../src/data/fallback/public-content.ts', import.meta.url)
const [blogSource, contentSource, blogFile, contentFile] = await Promise.all([
  readFile(blogFallbackUrl, 'utf8'),
  readFile(contentFallbackUrl, 'utf8'),
  stat(blogFallbackUrl),
  stat(contentFallbackUrl),
])

function extractSection(source, key) {
  const start = source.indexOf(`${key}: [`)
  if (start === -1) return ''
  const tail = source.slice(start)
  const end = tail.indexOf('\n  ],')
  return end === -1 ? tail : tail.slice(0, end)
}

function unique(values) {
  return [...new Set(values)]
}

function toDateString(value) {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? new Date().toISOString().slice(0, 10)
    : date.toISOString().slice(0, 10)
}

const portfolioSection = extractSection(contentSource, 'portfolio_items')
const portfolioSlugs = unique(
  [...portfolioSection.matchAll(/entry\(\s*['"]([a-z0-9-]+)['"]/g)].map(
    (match) => match[1],
  ),
)
const blogSlugs = unique(
  [...blogSource.matchAll(/^\s*slug:\s*['"]([a-z0-9-]+)['"]/gm)].map(
    (match) => match[1],
  ),
)
const publishedAt =
  blogSource.match(/const publishedAt\s*=\s*['"]([^'"]+)['"]/)?.[1] ??
  blogFile.mtime.toISOString()
const buildDay = toDateString(new Date())
const fallbackDay = toDateString(
  new Date(Math.max(blogFile.mtimeMs, contentFile.mtimeMs)),
)
const articleDay = toDateString(publishedAt)

const routes = [
  ...staticRoutes.map((route) => ({ ...route, lastmod: buildDay })),
  ...portfolioSlugs.map((slug) => ({
    path: `/portfolio/${slug}`,
    changefreq: 'monthly',
    priority: '0.6',
    lastmod: fallbackDay,
  })),
  ...blogSlugs.map((slug) => ({
    path: `/blog/${slug}`,
    changefreq: 'monthly',
    priority: '0.6',
    lastmod: articleDay,
  })),
]

const escapeXml = (value) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')

const entries = routes.flatMap((route) =>
  languages.map((language) => {
    const url = new URL(route.path, origin)
    url.searchParams.set('lang', language)
    const alternates = languages
      .map((alternate) => {
        const alternateUrl = new URL(route.path, origin)
        alternateUrl.searchParams.set('lang', alternate)
        return `    <xhtml:link rel="alternate" hreflang="${alternate}" href="${escapeXml(alternateUrl.toString())}" />`
      })
      .join('\n')
    return [
      '  <url>',
      `    <loc>${escapeXml(url.toString())}</loc>`,
      `    <lastmod>${route.lastmod}</lastmod>`,
      `    <changefreq>${route.changefreq}</changefreq>`,
      `    <priority>${route.priority}</priority>`,
      alternates,
      `    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(new URL(route.path, origin).toString())}" />`,
      '  </url>',
    ].join('\n')
  }),
)

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${entries.join('\n')}\n</urlset>\n`
const robots = `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /portal\nDisallow: /health\nSitemap: ${origin}/sitemap.xml\n`

await Promise.all([
  writeFile(new URL('../public/sitemap.xml', import.meta.url), sitemap),
  writeFile(new URL('../public/robots.txt', import.meta.url), robots),
])
