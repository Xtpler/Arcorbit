import type { ReactNode } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

import { Logo } from '@/components/brand/logo'
import { LanguageSwitch } from '@/components/ui/language-switch'
import { ThemeToggle } from '@/components/ui/theme-toggle'

import './orbit-auth.css'

interface OrbitAuthShellProps {
  children: ReactNode
}

export function OrbitAuthShell({ children }: OrbitAuthShellProps) {
  const { t } = useTranslation()

  return (
    <div className="orbit-auth">
      <header className="orbit-auth-topbar">
        <Link to="/" className="orbit-auth-brand" aria-label={t('brand.name')}>
          <Logo className="size-8" />
          <span className="orbit-auth-brand-name">{t('brand.name')}</span>
        </Link>
        <div className="orbit-auth-controls">
          <Link to="/" className="orbit-auth-home-link">
            <ArrowLeft aria-hidden="true" className="size-4 rtl:-scale-x-100" />
            <span>{t('actions.backHome')}</span>
          </Link>
          <LanguageSwitch />
          <ThemeToggle />
        </div>
      </header>
      <main className="orbit-auth-main">{children}</main>
    </div>
  )
}
