import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

import { PortalFrame } from '@/components/portal/portal-frame'
import { useAuth } from '@/hooks/use-auth'
import { useSessionInactivity } from '@/hooks/use-session-inactivity'

export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  useSessionInactivity(Boolean(user), '/portal/login')
  const location = useLocation()
  const { t } = useTranslation()

  if (loading) {
    return (
      <PortalFrame>
        <p role="status" className="rounded-card border border-line bg-card p-6 text-sm text-muted-foreground">
          {t('portal.loading')}
        </p>
      </PortalFrame>
    )
  }

  if (!user) {
    return (
      <Navigate
        to="/portal/login"
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    )
  }

  return children
}
