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
    const call = {
      url,
      headers: init?.headers ?? {},
      body: init?.body ? JSON.parse(init.body) : null,
    }
    calls.push(call)
    return handler(call, calls.length, init)
  }
  return calls
}

function openAiResponse(project = VALID_PROJECT, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers(),
    text: async () => JSON.stringify(
      status >= 200 && status < 300
        ? { choices: [{ message: { content: JSON.stringify(project) } }] }
        : { error: { message: 'provider unavailable' } },
    ),
  }
}

function anthropicResponse(project = VALID_PROJECT, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers(),
    text: async () => JSON.stringify(
      status >= 200 && status < 300
        ? { content: [{ type: 'text', text: JSON.stringify(project) }] }
        : { error: { type: 'api_error' } },
    ),
  }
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

test('Gemini OK returns a validated project without calling the fallback', async () => {
  const calls = installFetch(() => successResponse())

  const outcome = await generatePreviewProject({
    apiKey: API_KEY,
    model: MODELS[0],
    fallbackProvider: 'openai',
    fallbackApiKey: 'test-openai-key',
    idea: 'A neighborhood restaurant for seasonal Levantine plates',
    locale: 'en',
    deadlineMs: 20_000,
  })

  assert.equal(outcome.ok, true)
  assert.equal(outcome.model, MODELS[0])
  assert.equal(calls.length, 1)
  assert.ok(calls[0].url.includes('generativelanguage.googleapis.com'))
})

test('Gemini 503 then OpenAI fallback OK returns the same validated JSON output', async () => {
  const calls = installFetch((call) => {
    if (call.url.includes('generativelanguage.googleapis.com')) return geminiResponse({}, 503)
    return openAiResponse()
  })

  const outcome = await generatePreviewProject({
    apiKey: API_KEY,
    model: MODELS[0],
    fallbackProvider: 'openai',
    fallbackApiKey: 'test-openai-key',
    idea: 'A neighborhood restaurant for seasonal Levantine plates',
    locale: 'en',
    deadlineMs: 20_000,
  })

  assert.equal(outcome.ok, true)
  assert.equal(outcome.model, 'gpt-4o-mini')
  assert.equal(calls.length, 2)
  assert.ok(calls[0].url.includes('generativelanguage.googleapis.com'))
  assert.equal(calls[1].url, 'https://api.openai.com/v1/chat/completions')
  assert.equal(calls[1].headers.Authorization, 'Bearer test-openai-key')
  assert.equal(calls[1].body.response_format.type, 'json_schema')
  assert.equal(calls[1].body.response_format.json_schema.strict, true)
  assert.equal(calls[1].body.response_format.json_schema.schema.properties.files.type, 'object')
  assert.equal(calls[1].body.response_format.json_schema.schema.additionalProperties, false)
  const js = outcome.value.files.find((file) => file.path === 'app.js')?.content ?? ''
  assert.ok(js.startsWith('window.alert=window.confirm=window.prompt=function(){return false};'))
})

test('Gemini 429 then Anthropic fallback OK requests strict JSON', async () => {
  const calls = installFetch((call) => {
    if (call.url.includes('generativelanguage.googleapis.com')) return geminiResponse({}, 429)
    return anthropicResponse()
  })

  const outcome = await generatePreviewProject({
    apiKey: API_KEY,
    model: MODELS[0],
    fallbackProvider: 'anthropic',
    fallbackApiKey: 'test-anthropic-key',
    idea: 'A booking app for local art workshops',
    locale: 'ar',
    deadlineMs: 20_000,
  })

  assert.equal(outcome.ok, true)
  assert.equal(outcome.model, 'claude-sonnet-4-5-20250929')
  assert.equal(outcome.value.analysis.language, 'ar')
  assert.equal(calls.length, 2)
  assert.equal(calls[1].url, 'https://api.anthropic.com/v1/messages')
  assert.equal(calls[1].headers['x-api-key'], 'test-anthropic-key')
  assert.equal(calls[1].body.output_format.type, 'json_schema')
  assert.equal(calls[1].body.output_format.schema.required.includes('files'), true)
})

test('returns one safe error code when Gemini and the fallback both fail', async () => {
  for (const [status, expected] of [[503, 'provider_busy'], [429, 'rate_limited']]) {
    const calls = installFetch(() => (status === 503 ? geminiResponse({}, 503) : geminiResponse({}, 429)))
    const outcome = await generatePreviewProject({
      apiKey: API_KEY,
      model: MODELS[0],
      fallbackProvider: 'openai',
      fallbackApiKey: 'test-openai-key',
      idea: 'A booking app for local art workshops',
      locale: 'en',
      deadlineMs: 20_000,
    })
    assert.equal(outcome.ok, false)
    assert.equal(outcome.kind, expected)
    assert.equal(calls.length, 2)
    assert.ok(calls[0].url.includes('generativelanguage.googleapis.com'))
    assert.equal(calls[1].url, 'https://api.openai.com/v1/chat/completions')
  }

  const timeoutCalls = installFetch((_call, _index, init) => new Promise((_resolve, reject) => {
    const signal = init?.signal
    if (signal?.aborted) {
      reject(new Error('aborted'))
      return
    }
    signal?.addEventListener('abort', () => reject(new Error('aborted')), { once: true })
  }))
  const timeoutOutcome = await generatePreviewProject({
    apiKey: API_KEY,
    model: MODELS[0],
    fallbackProvider: 'openai',
    fallbackApiKey: 'test-openai-key',
    idea: 'A booking app for local art workshops',
    locale: 'en',
    deadlineMs: 2_500,
  })
  assert.equal(timeoutOutcome.ok, false)
  assert.equal(timeoutOutcome.kind, 'timeout')
  assert.ok(timeoutCalls.length >= 1)
})
