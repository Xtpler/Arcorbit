import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

import { Logo } from '@/components/brand/logo'
import { NotificationBell } from '@/components/notifications/notification-bell'
import { Container } from '@/components/ui/container'
import { LanguageToggle } from '@/components/ui/language-toggle'
import { ThemeToggle } from '@/components/ui/theme-toggle'

export function PortalFrame({ children }: { children: ReactNode }) {
  const { t } = useTranslation()

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-line bg-background/80">
        <Container className="flex min-h-16 items-center gap-3">
          <Link
            to="/portal"
            className="flex items-center gap-2 rounded-button font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label={t('portal.dashboard')}
          >
            <Logo className="size-8" />
            <span>{t('brand.name')}</span>
          </Link>
          <nav className="ms-auto flex items-center gap-1" aria-label={t('portal.navigation')}>
            <Link
              to="/portal"
              className="hidden rounded-button px-3 py-2 text-sm text-muted-foreground hover:bg-card hover:text-foreground sm:inline-flex"
            >
              {t('portal.dashboard')}
            </Link>
            <LanguageToggle />
            <ThemeToggle />
            <NotificationBell />
          </nav>
        </Container>
      </header>
      <main className="py-8 sm:py-12">
        <Container>{children}</Container>
      </main>
    </div>
  )
}
