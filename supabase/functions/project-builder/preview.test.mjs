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

const { generatePreviewProject, resolveProviderConfig } = await import('../_shared/gemini-preview.ts')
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

function makeEnv(vars = {}) {
  const defaults = {
    PREVIEW_PROVIDER_ORDER: 'gemini,groq,openrouter',
    GEMINI_API_KEY: 'test-gemini-key',
    GROQ_API_KEY: 'test-groq-key',
    OPENROUTER_API_KEY: 'test-openrouter-key',
    GEMINI_MODEL: 'gemini-test-flash',
    GROQ_MODEL: 'groq-test-instruct',
    OPENROUTER_MODEL: 'openrouter-test/free',
  }
  const merged = { ...defaults, ...vars }
  return { get: (name) => merged[name] }
}

function jsonResponse(payload, status = 200, headers = {}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers(headers),
    text: async () => typeof payload === 'string' ? payload : JSON.stringify(payload),
  }
}

function successResponse(project = VALID_PROJECT) {
  return jsonResponse({
    candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(project) }] } }],
  })
}

function chatResponse(project = VALID_PROJECT, status = 200) {
  return jsonResponse(
    status >= 200 && status < 300
      ? { choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(project) } }] }
      : { error: { message: 'provider error details' } },
    status,
  )
}

function discoveryResponse(provider, ids) {
  if (provider === 'gemini') {
    return jsonResponse({
      models: ids.map((id) => ({ name: `models/${id}`, supportedGenerationMethods: ['generateContent'] })),
    })
  }
  if (provider === 'groq') {
    return jsonResponse({ data: ids.map((id) => ({ id, active: true })) })
  }
  return jsonResponse({ data: ids.map((id) => ({ id, name: id })) })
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

test('provider order defaults to gemini,groq,openrouter and reads keys only from secrets', () => {
  assert.deepEqual(
    resolveProviderConfig(makeEnv()).map((p) => p.provider),
    ['gemini', 'groq', 'openrouter'],
  )
  assert.deepEqual(
    resolveProviderConfig(makeEnv({ PREVIEW_PROVIDER_ORDER: 'groq,openrouter,gemini', GEMINI_API_KEY: '' }))
      .map((p) => p.provider),
    ['groq', 'openrouter'],
  )
  assert.equal(resolveProviderConfig({ get: () => undefined }).length, 0)
})

test('Gemini OK returns validated strict JSON without calling Groq or OpenRouter', async () => {
  const calls = installFetch(() => successResponse())

  const outcome = await generatePreviewProject({
    env: makeEnv(),
    idea: 'A neighborhood restaurant for seasonal Levantine plates',
    locale: 'en',
    deadlineMs: 20_000,
  })

  assert.equal(outcome.ok, true)
  assert.equal(outcome.model, 'gemini-test-flash')
  assert.equal(calls.length, 1)
  assert.ok(calls[0].url.includes('generativelanguage.googleapis.com'))
  assert.equal(calls[0].body.generationConfig.responseMimeType, 'application/json')
  assert.equal(calls[0].body.generationConfig.responseSchema.properties.files.type, 'OBJECT')
  assert.equal(calls[0].headers['x-goog-api-key'], 'test-gemini-key')
})

test('Gemini 503 then Groq OK returns the same validated JSON output', async () => {
  const calls = installFetch((call) => {
    if (call.url.includes('generativelanguage.googleapis.com')) return jsonResponse({}, 503)
    if (call.url === 'https://api.groq.com/openai/v1/chat/completions') return chatResponse()
    return jsonResponse({}, 503)
  })

  const outcome = await generatePreviewProject({
    env: makeEnv(),
    idea: 'A neighborhood restaurant for seasonal Levantine plates',
    locale: 'en',
    deadlineMs: 20_000,
  })

  assert.equal(outcome.ok, true)
  assert.equal(outcome.model, 'groq-test-instruct')
  assert.equal(calls.length, 2)
  assert.equal(calls[1].url, 'https://api.groq.com/openai/v1/chat/completions')
  assert.equal(calls[1].headers.Authorization, 'Bearer test-groq-key')
  assert.equal(calls[1].body.response_format.type, 'json_object')
  assert.ok(calls[1].body.messages[0].content.includes('"required":["language"'))
  assert.equal(outcome.value.analysis.language, 'en')
  const js = outcome.value.files.find((file) => file.path === 'app.js')?.content ?? ''
  assert.ok(js.startsWith('window.alert=window.confirm=window.prompt=function(){return false};'))
})

test('all providers fail and only one safe code is returned with no provider names or raw errors', async () => {
  const calls = installFetch((call) => {
    if (call.url.includes('generativelanguage.googleapis.com')) return jsonResponse({}, 503)
    if (call.url.includes('api.groq.com')) return jsonResponse({}, 503)
    return jsonResponse({}, 503)
  })

  const outcome = await generatePreviewProject({
    env: makeEnv(),
    idea: 'A booking app for local art workshops',
    locale: 'en',
    deadlineMs: 20_000,
  })

  assert.equal(outcome.ok, false)
  assert.equal(outcome.kind, 'provider_busy')
  assert.equal(calls.length, 3)
  assert.equal(outcome.model, 'none')
  assert.equal(JSON.stringify(outcome).toLowerCase().includes('groq'), false)
  assert.equal(JSON.stringify(outcome).includes('provider error details'), false)

  const rateCalls = installFetch(() => jsonResponse({}, 429))
  const rateOutcome = await generatePreviewProject({
    env: makeEnv(),
    idea: 'A booking app for local art workshops',
    locale: 'en',
    deadlineMs: 20_000,
  })
  assert.equal(rateCalls.length, 3)
  assert.equal(rateOutcome.ok, false)
  assert.equal(rateOutcome.kind, 'rate_limited')

  const timeoutCalls = installFetch((_call, _index, init) => new Promise((_resolve, reject) => {
    const signal = init?.signal
    if (signal?.aborted) {
      reject(new Error('aborted'))
      return
    }
    signal?.addEventListener('abort', () => reject(new Error('aborted')), { once: true })
  }))
  const timeoutOutcome = await generatePreviewProject({
    env: makeEnv(),
    idea: 'A booking app for local art workshops',
    locale: 'en',
    deadlineMs: 2_000,
  })
  assert.ok(timeoutCalls.length >= 1)
  assert.equal(timeoutOutcome.ok, false)
  assert.equal(timeoutOutcome.kind, 'timeout')
})

test('OpenRouter free model is discovered when Gemini and Groq are disabled', async () => {
  const env = makeEnv({
    GEMINI_API_KEY: '',
    GROQ_API_KEY: '',
    OPENROUTER_MODEL: '',
  })
  const freeModel = 'example-org/flash-9b:free'
  const calls = installFetch((call) => {
    if (call.url === 'https://openrouter.ai/api/v1/models') {
      return discoveryResponse('openrouter', [
        'example-org/paid-70b',
        'example-org/another-paid-v1',
        freeModel,
        'example-org/ultrafree-8b:free',
      ])
    }
    if (call.url === 'https://openrouter.ai/api/v1/chat/completions') {
      return call.body.model === freeModel ? chatResponse() : jsonResponse({}, 503)
    }
    return jsonResponse({}, 503)
  })

  const outcome = await generatePreviewProject({
    env,
    idea: 'A neighborhood restaurant for seasonal Levantine plates',
    locale: 'en',
    deadlineMs: 20_000,
  })

  assert.equal(outcome.ok, true)
  assert.equal(outcome.model, freeModel)
  assert.ok(calls.some((c) => c.url === 'https://openrouter.ai/api/v1/models'))
  const completions = calls.filter((c) => c.url === 'https://openrouter.ai/api/v1/chat/completions')
  assert.equal(completions[0].body.model, freeModel)
  assert.equal(completions[0].headers.Authorization, 'Bearer test-openrouter-key')
})

test('Groq discovers the fastest instruct model when GROQ_MODEL is missing', async () => {
  const env = makeEnv({
    GEMINI_API_KEY: '',
    OPENROUTER_API_KEY: '',
    GROQ_MODEL: '',
  })
  const calls = installFetch((call) => {
    if (call.url === 'https://api.groq.com/openai/v1/models') {
      return discoveryResponse('groq', [
        'meta-llama/llama-3.3-70b-versatile',
        'llama-3.1-8b-instant',
        'whisper-large-v3',
        'deepseek-r1-distill-llama-70b',
      ])
    }
    if (call.url === 'https://api.groq.com/openai/v1/chat/completions') return chatResponse()
    return jsonResponse({}, 503)
  })

  const outcome = await generatePreviewProject({
    env,
    idea: 'A booking app for local art workshops',
    locale: 'en',
    deadlineMs: 20_000,
  })

  assert.equal(outcome.ok, true)
  assert.equal(outcome.model, 'llama-3.1-8b-instant')
  assert.ok(calls.some((c) => c.url === 'https://api.groq.com/openai/v1/models'))
})

test('invalid output fails over to the next provider', async () => {
  const invalid = structuredClone(VALID_PROJECT)
  invalid.files.html = invalid.files.html.replace(/<svg[\s\S]*?<\/svg>/, '')
  const calls = installFetch((call) => {
    if (call.url.includes('generativelanguage.googleapis.com')) return successResponse(invalid)
    return chatResponse()
  })

  const outcome = await generatePreviewProject({
    env: makeEnv(),
    idea: 'A neighborhood restaurant for seasonal Levantine plates',
    locale: 'en',
    deadlineMs: 20_000,
  })

  assert.equal(outcome.ok, true)
  assert.equal(outcome.model, 'groq-test-instruct')
  assert.ok(calls.some((c) => c.url.includes('generativelanguage.googleapis.com')))
  assert.ok(calls.some((c) => c.url.includes('api.groq.com')))
})

test('neutralizes alert() calls and injects a non-blocking toast helper', async () => {
  installFetch(() => successResponse())

  const outcome = await generatePreviewProject({
    env: makeEnv(),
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
    env: makeEnv(),
    idea: 'A neighborhood restaurant for seasonal Levantine plates',
    locale: 'en',
  })

  assert.equal(outcome.ok, false)
  assert.equal(outcome.kind, 'provider_busy')
  assert.equal(outcome.security, true)
  assert.equal(outcome.attempt, 1)
  assert.equal(calls.length, 1)
})

test('performs one repair retry for a non-security validation failure', async () => {
  const lowQuality = structuredClone(VALID_PROJECT)
  lowQuality.files.html = lowQuality.files.html.replace(/<svg[\s\S]*?<\/svg>/, '')
  const calls = installFetch((_call, index) =>
    index === 1 ? successResponse(lowQuality) : successResponse(),
  )

  const outcome = await generatePreviewProject({
    env: makeEnv(),
    idea: 'A neighborhood restaurant for seasonal Levantine plates',
    locale: 'en',
  })

  assert.equal(outcome.ok, true)
  assert.equal(calls.length, 2)
  assert.ok(calls[1].body.contents[0].parts[0].text.includes('single targeted repair'))
})

test('caches successful previews for 24h and serves an identical idea from cache', async () => {
  const calls = installFetch(() => successResponse())
  const client = memorySupabaseClient()
  const firstOutcome = await generatePreviewProject({
    env: makeEnv(),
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
