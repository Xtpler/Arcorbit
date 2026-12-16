import { useTranslation } from 'react-i18next'

import {
  normalizeLanguage,
  type Language,
} from '@/lib/i18n'

interface UseLanguageResult {
  language: Language
  isRtl: boolean
  toggleLanguage: () => void
}

export function useLanguage(): UseLanguageResult {
  const { i18n } = useTranslation()
  const language = normalizeLanguage(i18n.resolvedLanguage ?? i18n.language)
  const isRtl = language === 'ar'

  const toggleLanguage = (): void => {
    void i18n.changeLanguage(isRtl ? 'en' : 'ar')
  }

  return { language, isRtl, toggleLanguage }
}
