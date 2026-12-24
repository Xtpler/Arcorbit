import { useEffect, type ReactNode } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

import { PortalFrame } from '@/components/portal/portal-frame'
import { useAuth } from '@/hooks/use-auth'
import { useSessionInactivity } from '@/hooks/use-session-inactivity'

const AUTH_NEXT_KEY = 'arcorbit-auth-next'

function getSafeNextPath(value: string | null): string | null {
  if (!value) return null
  return value.startsWith('/') && !value.startsWith('//') ? value : null
}

export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  useSessionInactivity(Boolean(user), '/portal/login')
  const location = useLocation()
  const navigate = useNavigate()
  const { t } = useTranslation()

  useEffect(() => {
    if (!user) return
    let next: string | null = null
    try {
      next = window.sessionStorage.getItem(AUTH_NEXT_KEY)
      if (next) window.sessionStorage.removeItem(AUTH_NEXT_KEY)
    } catch {
      return
    }
    const safeNext = getSafeNextPath(next)
    if (safeNext && safeNext !== `${location.pathname}${location.search}`) {
      navigate(safeNext, { replace: true })
    }
  }, [user, location.pathname, location.search, navigate])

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
