import { useMutation } from '@tanstack/react-query'
import { LogOut } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { useSearchParams } from 'react-router-dom'

import { AdminFrame, type AdminNavItem } from '@/components/admin/admin-frame'
import { ClientsManager } from '@/components/admin/clients-manager'
import { AdminContentManager } from '@/components/admin/content-manager'
import { ErrorsManager } from '@/components/admin/errors-manager'
import { LeadsManager } from '@/components/admin/leads-manager'
import { MessagesManager } from '@/components/admin/messages-manager'
import { ContactMessagesManager } from '@/components/admin/contact-messages-manager'
import { AdminOverview } from '@/components/admin/overview'
import { ProjectsManager } from '@/components/admin/projects-manager'
import { SettingsManager } from '@/components/admin/settings-manager'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/use-auth'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { supabase } from '@/lib/supabase/client'
import type { AdminContentTable } from '@/lib/supabase/admin'

const NAV_ITEMS: AdminNavItem[] = [
  { id: 'overview', label: 'admin.overview' },
  { id: 'leads', label: 'admin.leads' },
  { id: 'clients', label: 'admin.clients' },
  { id: 'projects', label: 'admin.projects' },
  { id: 'messages', label: 'admin.messages' },
  { id: 'contact_messages', label: 'admin.contactMessages' },
  { id: 'errors', label: 'admin.errors' },
  { id: 'services', label: 'admin.services' },
  { id: 'portfolio_items', label: 'admin.portfolio' },
  { id: 'blog_posts', label: 'admin.blog' },
  { id: 'testimonials', label: 'admin.testimonials' },
  { id: 'settings', label: 'admin.settings' },
]

const CONTENT_TABLES: AdminContentTable[] = [
  'services',
  'portfolio_items',
  'blog_posts',
  'testimonials',
]

export function AdminPage() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedSection = searchParams.get('section') ?? 'overview'
  const activeSection = NAV_ITEMS.some((item) => item.id === requestedSection)
    ? requestedSection
    : 'overview'
  useDocumentTitle(t('admin.title'))

  const signOutMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.auth.signOut()
      if (error) {
        throw error
      }
    },
    onSuccess: () => toast.success(t('notifications.signedOut')),
    onError: () => toast.error(t('portal.actionError')),
  })

  function selectSection(section: string) {
    setSearchParams(section === 'overview' ? {} : { section }, { replace: true })
  }

  function renderSection() {
    if (activeSection === 'overview') return <AdminOverview />
    if (activeSection === 'leads') return <LeadsManager />
    if (activeSection === 'clients') return <ClientsManager />
    if (activeSection === 'projects') return <ProjectsManager />
    if (activeSection === 'messages') return <MessagesManager />
    if (activeSection === 'contact_messages') return <ContactMessagesManager />
    if (activeSection === 'errors') return <ErrorsManager />
    if (activeSection === 'settings') return <SettingsManager />
    if (CONTENT_TABLES.includes(activeSection as AdminContentTable)) {
      return <AdminContentManager table={activeSection as AdminContentTable} />
    }
    return <AdminOverview />
  }

  return (
    <AdminFrame items={NAV_ITEMS} active={activeSection} onSelect={selectSection}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p dir="ltr" className="selectable text-sm text-muted-foreground">{user?.email}</p>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          disabled={signOutMutation.isPending}
          onClick={() => signOutMutation.mutate()}
        >
          <LogOut aria-hidden="true" className="size-4" />
          {t('portal.signOut')}
        </Button>
      </div>
      {signOutMutation.isError ? (
        <p role="alert" className="mb-4 text-sm text-glow">{t('admin.actionError')}</p>
      ) : null}
      {renderSection()}
    </AdminFrame>
  )
}
