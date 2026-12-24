import { useMutation, useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'

import { AdminErrorBoundary } from '@/components/admin/admin-ui'
import { ADMIN_NAV_ITEMS, AdminFrame } from '@/components/admin/admin-frame'
import { ClientsManager } from '@/components/admin/clients-manager'
import { AdminContentManager } from '@/components/admin/content-manager'
import { ContactMessagesManager } from '@/components/admin/contact-messages-manager'
import { ErrorsManager } from '@/components/admin/errors-manager'
import { AdminHealthSection } from '@/components/admin/health-manager'
import { LeadsManager } from '@/components/admin/leads-manager'
import { MessagesManager } from '@/components/admin/messages-manager'
import { AdminOverview } from '@/components/admin/overview'
import { ProjectsManager } from '@/components/admin/projects-manager'
import { SettingsManager } from '@/components/admin/settings-manager'
import { NotificationCenter } from '@/components/admin/notification-center'
import { useAuth } from '@/hooks/use-auth'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { fetchAdminNavCounts, type AdminContentTable } from '@/lib/supabase/admin'
import { supabase } from '@/lib/supabase/client'

const CONTENT_TABLES: AdminContentTable[] = [
  'services',
  'portfolio_items',
  'blog_posts',
  'testimonials',
]

const VALID_SECTIONS = new Set([
  ...ADMIN_NAV_ITEMS.map((item) => item.id),
  'notifications',
])

export function AdminPage() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedSection = searchParams.get('section') ?? 'overview'
  const activeSection = VALID_SECTIONS.has(requestedSection) ? requestedSection : 'overview'
  const focus = searchParams.get('focus') ?? undefined
  const action = searchParams.get('action') ?? undefined
  const tab = searchParams.get('tab') ?? undefined
  useDocumentTitle(t('admin.title'))

  const countsQuery = useQuery({
    queryKey: ['admin-nav-counts', user?.id],
    queryFn: () => fetchAdminNavCounts(user!.id),
    enabled: Boolean(user),
    staleTime: 30_000,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  })

  const signOutMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.auth.signOut()
      if (error) throw error
    },
    onSuccess: () => toast.success(t('notifications.signedOut')),
    onError: () => toast.error(t('portal.actionError')),
  })

  function selectSection(section: string, params?: Record<string, string>) {
    const next = new URLSearchParams()
    if (section !== 'overview') next.set('section', section)
    if (params) {
      for (const [key, value] of Object.entries(params)) {
        if (value) next.set(key, value)
      }
    }
    setSearchParams(next, { replace: true })
  }

  function renderSection() {
    switch (activeSection) {
      case 'overview':
        return <AdminOverview userId={user?.id ?? ''} onSelect={selectSection} />
      case 'leads':
        return <LeadsManager focusId={focus} onNavigate={selectSection} />
      case 'clients':
        return <ClientsManager focusId={focus} onNavigate={selectSection} />
      case 'projects':
        return <ProjectsManager focusId={focus} action={action} />
      case 'messages':
        return <MessagesManager focusId={focus} />
      case 'contact_messages':
        return <ContactMessagesManager focusId={focus} />
      case 'errors':
        return <ErrorsManager />
      case 'settings':
        return <SettingsManager initialTab={tab} onOpenNotifications={() => selectSection('notifications')} />
      case 'health':
        return <AdminHealthSection />
      case 'notifications':
        return <NotificationCenter />
      default:
        if (CONTENT_TABLES.includes(activeSection as AdminContentTable)) {
          return (
            <AdminContentManager
              table={activeSection as AdminContentTable}
              focusId={focus}
              action={action}
            />
          )
        }
        return <AdminOverview userId={user?.id ?? ''} onSelect={selectSection} />
    }
  }

  return (
    <AdminFrame
      active={activeSection}
      counts={countsQuery.data}
      userEmail={user?.email}
      signingOut={signOutMutation.isPending}
      signOutError={signOutMutation.isError}
      onSignOut={() => signOutMutation.mutate()}
      onSelect={selectSection}
    >
      <AdminErrorBoundary key={`${activeSection}:${focus ?? ''}:${action ?? ''}:${tab ?? ''}`}>
        {renderSection()}
      </AdminErrorBoundary>
    </AdminFrame>
  )
}
