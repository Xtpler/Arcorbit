import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { afterEach, test } from 'node:test'

// Deno Edge Functions use npm: specifiers; map them to local node_modules for Node's test runner.
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'npm:zod@4') return nextResolve('zod', context)
    return nextResolve(specifier, context)
  },
})

const { generatePreviewProject } = await import('../_shared/gemini-preview.ts')
const {
  findCachedPreview,
  previewCacheId,
  saveCachedPreview,
} = await import('../_shared/preview-cache.ts')
const {
  PREVIEW_DIALOG_NEUTRALIZER,
  parseGeneratedProject,
} = await import('../_shared/preview-files.ts')
const { PREVIEW_RUNTIME_HTML } = await import('../_shared/preview-runtime-document.ts')

const originalFetch = globalThis.fetch
const API_KEY = 'test-api-key'
const MODELS = ['gemini-2.5-flash', 'gemini-2.5-pro']

const VALID_PROJECT = {
  language: 'en',
  title: 'Saffron Table',
  tagline: 'Seasonal Levantine plates, made to share',
  summary: 'A warm neighborhood restaurant with a filterable menu, dish details and reservations.',
  pages: ['Home', 'Menu', 'Reservations'],
  changeSummary: 'Initial interactive prototype.',
  design: {
    primary: '#f6efe5',
    secondary: '#b45309',
    accent: '#15803d',
    mood: 'Warm ceramic studio with cream paper and terracotta accents',
  },
  files: {
    html: [
      '<main><section data-view="home"><h1>Saffron Table</h1><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/></svg>',
      '<article class="card"><h2>Mezze</h2></article><article class="card"><h2>Grills</h2></article>',
      '<article class="card"><h2>Sweets</h2></article><article class="card"><h2>Tea</h2></article>',
      '</section><section data-view="menu"></section><section data-view="booking"></section></main>',
    ].join(''),
    css: ':root { --bg: #f6efe5; } body { background: var(--bg); color: #1c1917; font-family: system-ui, sans-serif; }',
    js: `(function () {
      var items = [
        { name: 'Hummus', detail: 'Chickpeas and tahini' },
        { name: 'Kebab', detail: 'Charcoal grilled lamb' }
      ];
      document.addEventListener('click', function () { alert('Order saved'); });
    })();`,
  },
}

assert.equal(parseGeneratedProject(JSON.stringify(VALID_PROJECT)).ok, true)

function geminiResponse(payload, status = 200, headers = {}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers(headers),
    text: async () => typeof payload === 'string' ? payload : JSON.stringify(payload),
  }
}

function successResponse(project = VALID_PROJECT) {
  return geminiResponse({
    candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(project) }] } }],
  })
}

function modelFromUrl(url) {
  return String(url).match(/\/models\/([^:]+):generateContent/)?.[1] ?? ''
}

function installFetch(handler) {
  const calls = []
  globalThis.fetch = async (input, init) => {
    const url = String(input)
    const call = { url, body: init?.body ? JSON.parse(init.body) : null }
    calls.push(call)
    return handler(call, calls.length)
  }
  return calls
}

function memorySupabaseClient() {
  const rows = new Map()
  let selectedId = ''
  return {
    rows,
    from(table) {
      assert.equal(table, 'preview_runs')
      return {
        select() {
          return {
            eq(column, value) {
              assert.equal(column, 'id')
              selectedId = value
              return {
                gt(column) {
                  assert.equal(column, 'expires_at')
                  return {
                    maybeSingle: async () => ({ data: rows.get(selectedId) ?? null, error: null }),
                  }
                },
              }
            },
          }
        },
        upsert: async (row) => {
          rows.set(row.id, row)
          return { error: null }
        },
      }
    },
  }
}

afterEach(() => {
  globalThis.fetch = originalFetch
})

test('retries a 503 with backoff and rotates to the next model', async () => {
  const calls = installFetch((call) => {
    if (modelFromUrl(call.url) === MODELS[0]) return geminiResponse({}, 503)
    return successResponse()
  })

  const outcome = await generatePreviewProject({
    apiKey: API_KEY,
    model: MODELS[0],
    fallbackModels: MODELS.slice(1),
    idea: 'A neighborhood restaurant for seasonal Levantine plates',
    locale: 'en',
    deadlineMs: 20_000,
  })

  assert.equal(outcome.ok, true)
  assert.equal(outcome.attempt, 2)
  assert.equal(outcome.model, MODELS[1])
  assert.deepEqual(calls.map((c) => modelFromUrl(c.url)), [MODELS[0], MODELS[1]])
})

test('returns safe provider_busy after all models fail with 503', async () => {
  const calls = installFetch((call) => {
    if (call.url.includes('/v1beta/models?')) return geminiResponse({ models: [] }, 503)
    return geminiResponse({}, 503)
  })

  const outcome = await generatePreviewProject({
    apiKey: API_KEY,
    model: MODELS[0],
    fallbackModels: MODELS.slice(1),
    idea: 'A booking app for local art workshops',
    locale: 'en',
    deadlineMs: 20_000,
  })

  assert.equal(outcome.ok, false)
  assert.equal(outcome.kind, 'provider_busy')
  assert.equal(outcome.attempt, 4)
  assert.equal(calls.filter((c) => c.url.includes(':generateContent')).length, 4)
})

test('neutralizes alert() calls and injects a non-blocking toast helper', async () => {
  installFetch(() => successResponse())

  const outcome = await generatePreviewProject({
    apiKey: API_KEY,
    model: MODELS[0],
    idea: 'A neighborhood restaurant for seasonal Levantine plates',
    locale: 'en',
  })

  assert.equal(outcome.ok, true)
  const js = outcome.value.files.find((file) => file.path === 'app.js')?.content ?? ''
  assert.ok(js.startsWith('window.alert=window.confirm=window.prompt=function(){return false};'))
  assert.ok(js.includes('window.__arcorbitToast('))
  assert.ok(js.includes("alert('Order saved')") === false)
  assert.ok(PREVIEW_RUNTIME_HTML.includes('window.alert=window.confirm=window.prompt=function(){return false};'))
  assert.ok(PREVIEW_RUNTIME_HTML.includes('dialogNeutralizer + js'))
  assert.equal(PREVIEW_DIALOG_NEUTRALIZER.includes('window.__arcorbitToast'), true)
  assert.ok(PREVIEW_RUNTIME_HTML.includes('sandbox') === false)

  const surface = readFileSync(new URL('../../../src/components/builder/preview-surface.tsx', import.meta.url), 'utf8')
  assert.ok(surface.includes('sandbox="allow-scripts"'))
  assert.equal(surface.includes('allow-modals'), false)
  assert.equal(surface.includes('allow-same-origin'), false)
})

test('rejects security violations immediately without a repair retry', async () => {
  const unsafe = structuredClone(VALID_PROJECT)
  unsafe.files.js = `(function () {
    fetch('/api/orders');
    console.log('send a confirmation message to the kitchen');
  })();`
  const calls = installFetch(() => successResponse(unsafe))

  const outcome = await generatePreviewProject({
    apiKey: API_KEY,
    model: MODELS[0],
    idea: 'A neighborhood restaurant for seasonal Levantine plates',
    locale: 'en',
  })

  assert.equal(outcome.ok, false)
  assert.equal(outcome.kind, 'invalid_output')
  assert.equal(outcome.security, true)
  assert.equal(outcome.attempt, 1)
  assert.equal(calls.length, 1)
})

test('performs one repair retry for a non-security validation failure', async () => {
  const lowQuality = structuredClone(VALID_PROJECT)
  lowQuality.files.html = lowQuality.files.html.replace(/<svg[\s\S]*?<\/svg>/, '')
  const calls = installFetch((call, index) =>
    index === 1 ? successResponse(lowQuality) : successResponse(),
  )

  const outcome = await generatePreviewProject({
    apiKey: API_KEY,
    model: MODELS[0],
    idea: 'A neighborhood restaurant for seasonal Levantine plates',
    locale: 'en',
  })

  assert.equal(outcome.ok, true)
  const generateCalls = calls.filter((c) => c.url.includes(':generateContent'))
  assert.equal(generateCalls.length, 2)
  assert.ok(generateCalls[1].body.contents[0].parts[0].text.includes('single targeted repair'))
})

test('caches successful previews for 24h and serves an identical idea from cache', async () => {
  const calls = installFetch(() => successResponse())
  const client = memorySupabaseClient()
  const firstOutcome = await generatePreviewProject({
    apiKey: API_KEY,
    model: MODELS[0],
    idea: 'A   neighborhood Restaurant for seasonal Levantine plates ',
    locale: 'en',
  })
  assert.equal(firstOutcome.ok, true)

  const saved = await saveCachedPreview(client, {
    idea: 'A   neighborhood Restaurant for seasonal Levantine plates ',
    locale: 'en',
    generated: firstOutcome.value,
    ipHash: 'a'.repeat(64),
  })
  assert.equal(await previewCacheId('A neighborhood restaurant for seasonal Levantine plates', 'en'), saved.id)
  assert.equal(
    new Date(saved.expiresAt).getTime() - new Date(saved.createdAt).getTime(),
    24 * 60 * 60 * 1000,
  )

  const cached = await findCachedPreview(
    client,
    'a neighborhood restaurant for seasonal Levantine plates',
    'en',
  )
  assert.ok(cached)
  assert.equal(cached.id, saved.id)
  assert.equal(cached.files.length, 3)
  assert.equal(calls.length, 1)
  assert.deepEqual(cached.analysis, firstOutcome.value.analysis)
})
