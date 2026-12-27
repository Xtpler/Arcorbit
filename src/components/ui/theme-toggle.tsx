import { Moon, Sun } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { useTheme } from '@/hooks/use-theme'

export function ThemeToggle() {
  const { t } = useTranslation()
  const { theme, toggleTheme } = useTheme()
  const isDark = theme === 'dark'
  const label = isDark ? t('theme.switchToLight') : t('theme.switchToDark')
  const shortLabel = isDark ? t('theme.light') : t('theme.dark')

  return (
    <Button
      variant="ghost"
      onClick={toggleTheme}
      aria-label={label}
      title={label}
      data-testid="theme-toggle"
      className="size-11 shrink-0 flex-col gap-0.5 border border-line-strong bg-surface p-0 text-foreground hover:border-primary hover:bg-card-strong print:hidden"
    >
      {isDark ? (
        <Sun aria-hidden="true" className="size-4" />
      ) : (
        <Moon aria-hidden="true" className="size-4" />
      )}
      <span aria-hidden="true" className="text-[10px] font-semibold leading-none">
        {shortLabel}
      </span>
    </Button>
  )
}
