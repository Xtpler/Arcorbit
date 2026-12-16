import { useQuery } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate } from 'react-router-dom'

import { PortalFrame } from '@/components/portal/portal-frame'
import { ContentState } from '@/components/content/content-state'
import { useAuth } from '@/hooks/use-auth'
import { useSessionInactivity } from '@/hooks/use-session-inactivity'
import { supabase } from '@/lib/supabase/client'

export function RequireAdmin({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  const { t } = useTranslation()
  useSessionInactivity(Boolean(user), '/admin/login')
  const roleQuery = useQuery({
    queryKey: ['user-role', user?.id, 'admin'],
    queryFn: async () => {
      if (!user) {
        throw new Error(t('admin.accessError'))
      }
      const { data, error } = await supabase.rpc('has_role', {
        _user_id: user.id,
        _role: 'admin',
      })
      if (error) {
        throw error
      }
      return data
    },
    enabled: Boolean(user),
    staleTime: 30_000,
  })

  if (loading || (user && roleQuery.isPending)) {
    return (
      <PortalFrame>
        <p role="status" className="rounded-card border border-line bg-card p-6 text-sm text-muted-foreground">
          {t('portal.loading')}
        </p>
      </PortalFrame>
    )
  }
  if (!user) {
    return <Navigate to="/admin/login" replace state={{ from: '/admin' }} />
  }
  if (roleQuery.isError) {
    return (
      <PortalFrame>
        <ContentState loading={false} error empty={false} />
      </PortalFrame>
    )
  }
  if (roleQuery.data !== true) {
    return <Navigate to="/portal" replace />
  }
  return children
}
