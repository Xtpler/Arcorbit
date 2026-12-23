import { fileURLToPath, URL } from 'node:url'
import type { IncomingMessage, ServerResponse } from 'node:http'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import {
  PREVIEW_RUNTIME_CSP,
  PREVIEW_RUNTIME_HTML,
} from './supabase/functions/_shared/preview-runtime-document.ts'

const DEFAULT_SITE_URL = 'https://arcorbit.dev'

function previewSandboxMiddleware(
  request: IncomingMessage,
  response: ServerResponse,
  next: (error?: unknown) => void,
) {
  const pathname = (request.url ?? '').split('?')[0]
  if (pathname !== '/preview-sandbox.html') {
    next()
    return
  }
  response.statusCode = 200
  response.setHeader('Content-Type', 'text/html; charset=utf-8')
  response.setHeader('Content-Security-Policy', PREVIEW_RUNTIME_CSP)
  response.setHeader('Referrer-Policy', 'no-referrer')
  response.setHeader('X-Content-Type-Options', 'nosniff')
  response.setHeader('Cache-Control', 'no-store')
  response.end(request.method === 'HEAD' ? undefined : PREVIEW_RUNTIME_HTML)
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const configuredSiteUrl = env.VITE_SITE_URL?.trim() || DEFAULT_SITE_URL
  let siteUrl: string
  try {
    const parsedUrl = new URL(configuredSiteUrl)
    if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
      throw new Error('URL must use http or https')
    }
    siteUrl = parsedUrl.origin
  } catch (error) {
    throw new Error(
      `VITE_SITE_URL must be a valid absolute URL. Received "${configuredSiteUrl}".`,
      { cause: error },
    )
  }

  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'site-origin-metadata',
        transformIndexHtml(html) {
          return html.replaceAll('__SITE_URL__', siteUrl)
        },
      },
      {
        name: 'preview-sandbox-runtime',
        configureServer(server) {
          server.middlewares.use(previewSandboxMiddleware)
        },
        configurePreviewServer(server) {
          server.middlewares.use(previewSandboxMiddleware)
        },
      },
    ],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    build: {
      sourcemap: false,
      rolldownOptions: {
        output: {
          minify: {
            compress: {
              dropConsole: true,
              dropDebugger: true,
            },
          },
          codeSplitting: {
            groups: [
              {
                name: 'react-vendor',
                test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/,
                minShareCount: 1,
              },
              {
                name: 'supabase-vendor',
                test: /node_modules[\\/]@supabase[\\/]/,
                minShareCount: 1,
              },
              {
                name: 'query-vendor',
                test: /node_modules[\\/]@tanstack[\\/]/,
                minShareCount: 1,
              },
              {
                name: 'motion-vendor',
                test: /node_modules[\\/](framer-motion|motion-dom|motion-utils)[\\/]/,
                minShareCount: 1,
              },
              {
                name: 'vendor',
                test: /node_modules[\\/]/,
                entriesAware: true,
                minShareCount: 1,
              },
            ],
          },
        },
      },
    },
  }
})
