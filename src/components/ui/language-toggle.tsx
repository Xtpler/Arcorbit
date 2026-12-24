import { Languages } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { useLanguage } from '@/hooks/use-language'
import { cn } from '@/lib/utils'

interface LanguageToggleProps {
  className?: string
  showLabel?: boolean
}

export function LanguageToggle({ className, showLabel = false }: LanguageToggleProps) {
  const { t } = useTranslation()
  const { isRtl, toggleLanguage } = useLanguage()
  const label = isRtl ? t('language.switchToEnglish') : t('language.switchToArabic')

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={toggleLanguage}
      aria-label={label}
      title={label}
      className={cn('gap-1.5 px-2.5 print:hidden', className)}
    >
      <Languages aria-hidden="true" className="size-4" />
      <span
        lang={isRtl ? 'en' : 'ar'}
        className={cn(
          showLabel ? 'inline' : 'hidden sm:inline',
          isRtl ? 'font-english' : 'font-arabic',
        )}
      >
        {isRtl ? t('language.english') : t('language.arabic')}
      </span>
    </Button>
  )
}
