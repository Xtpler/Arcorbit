import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

import { Logo } from '@/components/brand/logo'
import { NotificationBell } from '@/components/notifications/notification-bell'
import { Container } from '@/components/ui/container'
import { LanguageToggle } from '@/components/ui/language-toggle'
import { ThemeToggle } from '@/components/ui/theme-toggle'

export interface AdminNavItem {
  id: string
  label: string
}

interface AdminFrameProps {
  items: AdminNavItem[]
  active: string
  onSelect: (id: string) => void
  children: ReactNode
}

export function AdminFrame({ items, active, onSelect, children }: AdminFrameProps) {
  const { t } = useTranslation()

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-line bg-background/80">
        <Container className="flex min-h-16 items-center gap-3">
          <Link
            to="/admin"
            className="flex items-center gap-2 rounded-button font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label={t('admin.title')}
          >
            <Logo className="size-8" />
            <span>{t('admin.title')}</span>
          </Link>
          <nav className="ms-auto flex items-center gap-1">
            <Link
              to="/portal"
              className="hidden rounded-button px-3 py-2 text-sm text-muted-foreground hover:bg-card hover:text-foreground sm:inline-flex"
            >
              {t('portal.dashboard')}
            </Link>
            <LanguageToggle />
            <ThemeToggle />
            <NotificationBell admin />
          </nav>
        </Container>
      </header>
      <Container className="py-6 sm:py-9">
        <div className="grid gap-6 lg:grid-cols-[13rem_minmax(0,1fr)]">
          <nav
            aria-label={t('admin.navigation')}
            className="flex gap-2 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0"
          >
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-current={active === item.id ? 'page' : undefined}
                onClick={() => onSelect(item.id)}
                className={`shrink-0 rounded-button px-3 py-2 text-start text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${active === item.id ? 'bg-card text-foreground' : 'text-muted-foreground hover:bg-card hover:text-foreground'}`}
              >
                {t(item.label)}
              </button>
            ))}
          </nav>
          <main className="min-w-0">{children}</main>
        </div>
      </Container>
    </div>
  )
}
