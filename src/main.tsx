import cairoArabicFont from '@fontsource-variable/cairo/files/cairo-arabic-wght-normal.woff2?url'
import spaceGroteskFont from '@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2?url'
import '@fontsource-variable/cairo/wght.css'
import '@fontsource-variable/space-grotesk/wght.css'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'

import App from '@/App'
import { ThemeProvider } from '@/components/theme-provider'
import { RouteErrorBoundary } from '@/components/route-load-state'
import { AuthProvider } from '@/hooks/auth-provider'
import '@/lib/i18n'
import './index.css'

declare global {
  interface Window {
    __ARCORBIT_APP_MOUNTED__?: boolean
    __ARCORBIT_BOOT_READY__?: () => void
  }
}

const rootElement = document.getElementById('root')
const queryClient = new QueryClient()
const language = document.documentElement.lang
const fontPreload = document.createElement('link')
fontPreload.rel = 'preload'
fontPreload.as = 'font'
fontPreload.type = 'font/woff2'
fontPreload.crossOrigin = 'anonymous'
fontPreload.href = language === 'ar' ? cairoArabicFont : spaceGroteskFont
document.head.appendChild(fontPreload)

const fontFamily = language === 'ar'
  ? '"Cairo Variable", ui-sans-serif, system-ui, sans-serif'
  : '"Space Grotesk Variable", ui-sans-serif, system-ui, sans-serif'
void document.fonts.load(`400 16px ${fontFamily}`).catch(() => undefined)

const fontProbe = document.createElement('span')
fontProbe.setAttribute('aria-hidden', 'true')
fontProbe.style.cssText =
  'position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;'
fontProbe.style.fontFamily = fontFamily
fontProbe.textContent = language === 'ar' ? 'أركوربت' : 'Arcorbit'
document.body.appendChild(fontProbe)

if (!rootElement) {
  throw new Error('Root element not found')
}

createRoot(rootElement).render(
  <RouteErrorBoundary>
    <StrictMode>
      <ThemeProvider>
        <AuthProvider>
          <QueryClientProvider client={queryClient}>
            <BrowserRouter>
              <App />
            </BrowserRouter>
          </QueryClientProvider>
        </AuthProvider>
      </ThemeProvider>
    </StrictMode>
  </RouteErrorBoundary>,
)

window.setTimeout(() => {
  try {
    sessionStorage.removeItem('arcorbit-chunk-reload-at')
  } catch {
    // The error screen remains available when session storage is disabled.
  }
}, 30_000)

window.__ARCORBIT_APP_MOUNTED__ = true
window.__ARCORBIT_BOOT_READY__?.()
