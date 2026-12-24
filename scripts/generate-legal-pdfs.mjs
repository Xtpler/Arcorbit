import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const OUTPUT_DIR = path.join(ROOT, 'public', 'legal')
const LANGUAGES = ['en', 'ar']
const DOCUMENT_FILES = { privacy: 'privacy', terms: 'terms' }

const FONT_FILES = {
  en: [
    {
      file: 'node_modules/@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2',
      weight: '300 700',
    },
  ],
  ar: [
    {
      file: 'node_modules/@fontsource-variable/cairo/files/cairo-arabic-wght-normal.woff2',
      weight: '200 1000',
      unicodeRange:
        'U+0600-06FF,U+0750-077F,U+0870-088E,U+0890-0891,U+0897-08E1,U+08E3-08FF,U+200C-200E,U+2010-2011,U+204F,U+2E41,U+FB50-FDFF,U+FE70-FE74,U+FE76-FEFC,U+102E0-102FB,U+10E60-10E7E,U+10EC2-10EC4,U+10EFC-10EFF,U+1EE00-1EE03,U+1EE05-1EE1F,U+1EE21-1EE22,U+1EE24,U+1EE27,U+1EE29-1EE32,U+1EE34-1EE37,U+1EE39,U+1EE3B,U+1EE42,U+1EE47,U+1EE49,U+1EE4B,U+1EE4D-1EE4F,U+1EE51-1EE52,U+1EE54,U+1EE57,U+1EE59,U+1EE5B,U+1EE5D,U+1EE5F,U+1EE61-1EE62,U+1EE64,U+1EE67-1EE6A,U+1EE6C-1EE72,U+1EE74-1EE77,U+1EE79-1EE7C,U+1EE7E,U+1EE80-1EE89,U+1EE8B-1EE9B,U+1EEA1-1EEA3,U+1EEA5-1EEA9,U+1EEAB-1EEBB,U+1EEF0-1EEF1',
    },
    {
      file: 'node_modules/@fontsource-variable/cairo/files/cairo-latin-wght-normal.woff2',
      weight: '200 1000',
      unicodeRange:
        'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD',
    },
  ],
}

function readJson(relativePath) {
  return JSON.parse(readFileSync(path.join(ROOT, relativePath), 'utf8'))
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function interpolate(template, values) {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => values[key] ?? '')
}

function formatDate(locale, isoDate) {
  return new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${isoDate}T00:00:00Z`))
}

function fontFaceCss(language) {
  return FONT_FILES[language]
    .map(({ file, weight, unicodeRange }) => {
      const absolutePath = path.join(ROOT, file)
      if (!existsSync(absolutePath)) {
        throw new Error(`Missing font file: ${file}. Run npm install before building.`)
      }
      const base64 = readFileSync(absolutePath).toString('base64')
      const range = unicodeRange ? `\n  unicode-range: ${unicodeRange};` : ''
      return `@font-face {
  font-family: 'Arcorbit PDF';
  font-style: normal;
  font-weight: ${weight};
  src: url(data:font/woff2;base64,${base64}) format('woff2');${range}
}`
    })
    .join('\n')
}

function renderBody(rawText) {
  const blocks = rawText
    .replaceAll('\r\n', '\n')
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)

  return blocks
    .map((block) => {
      const lines = block
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
      const html = []
      let paragraphLines = []
      let listItems = []

      const flushParagraph = () => {
        if (paragraphLines.length === 0) return
        html.push(`<p>${paragraphLines.map(escapeHtml).join('<br>')}</p>`)
        paragraphLines = []
      }
      const flushList = () => {
        if (listItems.length === 0) return
        html.push(
          `<ul>${listItems.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>`,
        )
        listItems = []
      }

      for (const line of lines) {
        if (line.startsWith('- ')) {
          flushParagraph()
          listItems.push(line.slice(2))
        } else {
          flushList()
          paragraphLines.push(line)
        }
      }
      flushParagraph()
      flushList()
      return html.join('\n')
    })
    .join('\n')
}

function documentHtml({ language, document, locale, spec, fontFaces, logoDataUrl }) {
  const rtl = language === 'ar'
  const direction = rtl ? 'rtl' : 'ltr'
  const legal = locale.legal
  const docLocale = legal[document]
  const sections = spec.documents[document]
  const title = docLocale.title
  const intro = docLocale.intro
  const brandName = locale.brand.name
  const lastUpdatedLabel = interpolate(legal.lastUpdated, {
    date: formatDate(language, spec.lastUpdated),
  })
  const pageOf = legal.pageOf

  const sectionHtml = sections
    .map((key, index) => {
      const section = docLocale.sections[key]
      if (!section) {
        throw new Error(`Missing legal section "${document}.sections.${key}" in ${language}.json`)
      }
      return `<section class="legal-section">
  <h2><span class="section-number">${index + 1}.</span>${escapeHtml(section.title)}</h2>
  <div class="section-body">
${renderBody(section.body)}
  </div>
</section>`
    })
    .join('\n')

  const headerTemplate = `<!doctype html>
<html dir="${direction}">
<head>
<style>
${fontFaces}
* { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { margin: 0; font-family: 'Arcorbit PDF', Tahoma, Arial, sans-serif; color: #111318; }
.header { width: 100%; padding: 0 19mm; }
.header-inner { display: flex; align-items: center; justify-content: space-between; gap: 12px; border-bottom: 0.75px solid #dfe2ea; padding-bottom: 6px; }
.brand { display: flex; align-items: center; gap: 7px; }
.brand-logo { display: block; width: 22px; height: 22px; border-radius: 5px; }
.brand-name { font-size: 10.5pt; font-weight: 700; letter-spacing: -0.02em; }
[dir="rtl"] .brand-name { letter-spacing: 0; }
.meta { text-align: end; line-height: 1.35; }
.meta-title { font-size: 9.25pt; font-weight: 700; }
.meta-updated { margin-top: 1px; font-size: 8pt; color: #3f4658; }
</style>
</head>
<body>
<div class="header">
  <div class="header-inner">
    <div class="brand">
      <img class="brand-logo" src="${logoDataUrl}" alt="">
      <span class="brand-name">${escapeHtml(brandName)}</span>
    </div>
    <div class="meta">
      <div class="meta-title">${escapeHtml(title)}</div>
      <div class="meta-updated">${escapeHtml(lastUpdatedLabel)}</div>
    </div>
  </div>
</div>
</body>
</html>`

  const footerPageOf = escapeHtml(pageOf)
    .replace('{{page}}', '<span class="pageNumber"></span>')
    .replace('{{total}}', '<span class="totalPages"></span>')

  const footerTemplate = `<!doctype html>
<html dir="${direction}">
<head>
<style>
${fontFaces}
* { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { margin: 0; font-family: 'Arcorbit PDF', Tahoma, Arial, sans-serif; color: #3f4658; }
.footer { width: 100%; padding: 0 19mm; text-align: center; font-size: 8.25pt; letter-spacing: 0.015em; }
[dir="rtl"] .footer { letter-spacing: 0; }
</style>
</head>
<body>
<div class="footer">${footerPageOf}</div>
</body>
</html>`

  const html = `<!doctype html>
<html lang="${language}" dir="${direction}">
<head>
<meta charset="utf-8">
<title>${escapeHtml(title)} | ${escapeHtml(brandName)}</title>
<style>
${fontFaces}
@page { size: A4; }
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; background: #ffffff; color: #111318; }
body {
  font-family: 'Arcorbit PDF', Tahoma, Arial, sans-serif;
  font-size: 11.5pt;
  line-height: 1.62;
  -webkit-font-smoothing: antialiased;
  text-rendering: optimizeLegibility;
}
html[lang="ar"] body { line-height: 1.82; }
.document { width: 100%; }
.doc-head { margin: 0 0 8.5mm; padding-bottom: 4.5mm; border-bottom: 0.75px solid #e3e5ec; }
.doc-head h1 {
  margin: 0 0 3.5mm;
  color: #0b0d12;
  font-size: 25pt;
  font-weight: 700;
  line-height: 1.12;
  letter-spacing: -0.03em;
  break-after: avoid-page;
  page-break-after: avoid;
}
html[lang="ar"] .doc-head h1 { font-size: 23pt; line-height: 1.4; letter-spacing: 0; }
.doc-intro { margin: 0; color: #1d212b; font-size: 11.5pt; line-height: 1.65; }
html[lang="ar"] .doc-intro { line-height: 1.85; }
.legal-section { margin: 0 0 6.1mm; }
.legal-section h2 {
  margin: 0 0 2.1mm;
  color: #6d28d9;
  font-size: 13.2pt;
  font-weight: 700;
  line-height: 1.36;
  break-after: avoid-page;
  page-break-after: avoid;
  break-inside: avoid;
}
html[lang="ar"] .legal-section h2 { font-size: 13pt; line-height: 1.55; letter-spacing: 0; }
.section-number { display: inline-block; margin-inline-end: 0.4em; font-variant-numeric: tabular-nums; }
.section-body > :first-child { break-before: avoid-page; page-break-before: avoid; }
.section-body p:has(+ ul) { break-after: avoid-page; page-break-after: avoid; }
.section-body p { margin: 0 0 2.4mm; color: #151821; orphans: 3; widows: 3; }
.section-body p:last-child { margin-bottom: 0; }
.section-body ul { margin: 1.2mm 0 2.4mm; padding-inline-start: 5.25mm; break-inside: avoid-page; page-break-inside: avoid; }
.section-body li { margin: 0 0 1.25mm; padding-inline-start: 0.8mm; color: #151821; orphans: 3; widows: 3; }
.section-body li::marker { color: #6d28d9; }
.section-body li:last-child { margin-bottom: 0; }
</style>
</head>
<body>
<main class="document">
  <div class="doc-head">
    <h1>${escapeHtml(title)}</h1>
    <p class="doc-intro">${escapeHtml(intro)}</p>
  </div>
  ${sectionHtml}
</main>
</body>
</html>`

  return { html, headerTemplate, footerTemplate }
}

async function main() {
  const spec = readJson('src/lib/legal-documents.json')
  const locales = Object.fromEntries(
    LANGUAGES.map((language) => [language, readJson(`src/locales/${language}.json`)]),
  )
  const logoPath = path.join(ROOT, 'public', 'favicon.svg')
  const logoDataUrl = `data:image/svg+xml;base64,${Buffer.from(readFileSync(logoPath)).toString('base64')}`
  const outputs = []
  for (const language of LANGUAGES) {
    for (const document of Object.keys(spec.documents)) {
      outputs.push({
        language,
        document,
        filename: `${DOCUMENT_FILES[document]}-${language}.pdf`,
      })
    }
  }

  let browser
  try {
    const { chromium } = await import('@playwright/test')
    browser = await chromium.launch()
  } catch (error) {
    const missing = outputs.filter(({ filename }) => !existsSync(path.join(OUTPUT_DIR, filename)))
    if (missing.length === 0) {
      console.warn(
        'Playwright Chromium is unavailable; keeping the committed legal PDFs in public/legal/.',
      )
      return
    }
    throw new Error(
      `Playwright Chromium is required to generate legal PDFs (${missing
        .map(({ filename }) => filename)
        .join(', ')} missing).`,
      { cause: error },
    )
  }

  try {
    mkdirSync(OUTPUT_DIR, { recursive: true })
    for (const language of LANGUAGES) {
      const fontFaces = fontFaceCss(language)
      for (const document of Object.keys(spec.documents)) {
        const filename = `${DOCUMENT_FILES[document]}-${language}.pdf`
        const { html, headerTemplate, footerTemplate } = documentHtml({
          language,
          document,
          locale: locales[language],
          spec,
          fontFaces,
          logoDataUrl,
        })
        const page = await browser.newPage()
        await page.setContent(html, { waitUntil: 'load' })
        await page.evaluate(() => document.fonts.ready)
        const pdf = await page.pdf({
          path: path.join(OUTPUT_DIR, filename),
          format: 'A4',
          printBackground: true,
          displayHeaderFooter: true,
          headerTemplate,
          footerTemplate,
          margin: {
            top: '25mm',
            bottom: '20mm',
            left: '19mm',
            right: '19mm',
          },
        })
        await page.close()
        const sizeKb = (pdf.length / 1024).toFixed(1)
        console.log(`Generated public/legal/${filename} (${sizeKb} KB)`)
      }
    }
  } finally {
    await browser.close()
  }
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
