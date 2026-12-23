import {
  PREVIEW_RUNTIME_CSP,
  PREVIEW_RUNTIME_HTML,
} from '../_shared/preview-runtime-document.ts'

Deno.serve((request) => {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: { 'Allow': 'GET, HEAD, OPTIONS' } })
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Method not allowed.', { status: 405, headers: { 'Allow': 'GET, HEAD, OPTIONS' } })
  }
  const headers = new Headers({
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Security-Policy': PREVIEW_RUNTIME_CSP,
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'public, max-age=300',
    'Access-Control-Allow-Origin': '*',
  })
  return new Response(request.method === 'HEAD' ? null : PREVIEW_RUNTIME_HTML, {
    status: 200,
    headers,
  })
})
