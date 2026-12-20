import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'

import ar from '@/locales/ar.json'
import en from '@/locales/en.json'

export const supportedLanguages = ['en', 'ar'] as const

export type Language = (typeof supportedLanguages)[number]

const LANGUAGE_STORAGE_KEY = 'arcorbit-lang'

export function normalizeLanguage(language: string | undefined): Language {
  return language === 'ar' ? 'ar' : 'en'
}

function detectLanguage(): Language {
  try {
    const queryLanguage = new URLSearchParams(window.location.search).get('lang')
    if (queryLanguage === 'ar' || queryLanguage === 'en') {
      return queryLanguage
    }

    const stored = window.localStorage.getItem(LANGUAGE_STORAGE_KEY)
    if (stored === 'ar' || stored === 'en') {
      return stored
    }

    const browserLanguage = window.navigator.language.toLowerCase()
    return browserLanguage.startsWith('ar') ? 'ar' : 'en'
  } catch {
    return 'en'
  }
}

function applyDocumentLanguage(language: Language): void {
  const root = document.documentElement
  root.lang = language
  root.dir = language === 'ar' ? 'rtl' : 'ltr'

  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language)
    const url = new URL(window.location.href)
    if (url.searchParams.has('lang') && url.searchParams.get('lang') !== language) {
      url.searchParams.set('lang', language)
      window.history.replaceState(window.history.state, '', url)
    }
  } catch {
    // Storage may be unavailable (private mode); language still applies for the session.
  }
}

void i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    ar: { translation: ar },
  },
  lng: detectLanguage(),
  fallbackLng: 'en',
  supportedLngs: supportedLanguages,
  interpolation: {
    escapeValue: false,
  },
})

i18n.on('languageChanged', (language) => {
  applyDocumentLanguage(normalizeLanguage(language))
})

applyDocumentLanguage(normalizeLanguage(i18n.resolvedLanguage))

export default i18n
