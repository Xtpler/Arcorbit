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
import { AuthProvider } from '@/hooks/auth-provider'
import '@/lib/i18n'
import './index.css'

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

if (!rootElement) {
  throw new Error('Root element not found')
}

createRoot(rootElement).render(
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
  </StrictMode>,
)
