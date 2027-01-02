import { useTranslation } from 'react-i18next'

import { LanguageGlobeIcon } from '@/components/brand/brand-icons'
import { Button } from '@/components/ui/button'
import { useLanguage } from '@/hooks/use-language'

export function LanguageSwitch() {
  const { t } = useTranslation()
  const { isRtl, toggleLanguage } = useLanguage()
  const label = isRtl ? t('language.switchToEnglish') : t('language.switchToArabic')
  const shortLabel = isRtl ? 'EN' : 'AR'

  return (
    <Button
      variant="ghost"
      onClick={toggleLanguage}
      aria-label={label}
      title={label}
      data-testid="language-switch"
      className="size-11 shrink-0 flex-col gap-0.5 border border-line-strong bg-surface p-0 text-foreground hover:border-primary hover:bg-card-strong print:hidden"
    >
      <LanguageGlobeIcon className="size-4" />
      <span
        aria-hidden="true"
        lang={isRtl ? 'en' : 'ar'}
        className="font-english text-[10px] font-semibold leading-none"
      >
        {shortLabel}
      </span>
    </Button>
  )
}
