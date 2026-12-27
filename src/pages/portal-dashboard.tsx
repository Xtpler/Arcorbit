import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowUpRight, Bell, LogOut } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Link } from 'react-router-dom'

import { formatShortDate } from '@/lib/format'
import { ContentState } from '@/components/content/content-state'
import { PortalFrame } from '@/components/portal/portal-frame'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/use-auth'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { fetchNotifications, fetchProjectsForClient, markNotificationRead, useProjectsRealtime } from '@/lib/supabase/projects'
import { supabase } from '@/lib/supabase/client'

export function PortalDashboardPage() {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const [actionError, setActionError] = useState('')
  const projectsQuery = useQuery({
    queryKey: ['projects', user?.id],
    queryFn: () => fetchProjectsForClient(user!.id),
    enabled: Boolean(user),
  })
  const notificationsQuery = useQuery({
    queryKey: ['notifications', user?.id],
    queryFn: () => fetchNotifications(user!.id),
    enabled: Boolean(user),
  })
  useProjectsRealtime(user?.id)
  useDocumentTitle(t('portal.dashboard'))

  const markReadMutation = useMutation({
    mutationFn: (notificationId: string) =>
      markNotificationRead(notificationId, user!.id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ['notifications', user?.id],
      })
    },
    onError: () => setActionError(t('portal.actionError')),
  })
  const signOutMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.auth.signOut()
      if (error) {
        throw error
      }
    },
    onError: () => setActionError(t('portal.actionError')),
    onSuccess: () => toast.success(t('notifications.signedOut')),
  })

  const displayName =
    typeof user?.user_metadata.full_name === 'string'
      ? user.user_metadata.full_name
      : user?.email ?? ''
  const dateFormatter = { format: (value: string | number | Date) => formatShortDate(value, i18n.resolvedLanguage) }

  return (
    <PortalFrame>
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-accent-text">{t('portal.dashboard')}</p>
          <h1 className="selectable mt-2 text-3xl font-semibold tracking-tight">
            {t('portal.welcome', { name: displayName })}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild>
            <Link to="/portal/new-request">
              {t('portal.newRequest')}
              <ArrowUpRight aria-hidden="true" className="size-4 rtl:-scale-x-100" />
            </Link>
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={signOutMutation.isPending}
            onClick={() => signOutMutation.mutate()}
          >
            <LogOut aria-hidden="true" className="size-4" />
            {t('portal.signOut')}
          </Button>
        </div>
      </div>

      {actionError ? (
        <p role="alert" className="mt-5 rounded-button border border-ring/30 p-3 text-sm text-danger">
          {actionError}
        </p>
      ) : null}

      <section className="mt-9" aria-labelledby="portal-projects-heading">
        <h2 id="portal-projects-heading" className="text-xl font-semibold">
          {t('portal.projects')}
        </h2>
        <div className="mt-4">
          <ContentState
            loading={projectsQuery.isPending}
            error={projectsQuery.isError}
            empty={false}
          />
          {projectsQuery.data?.length === 0 ? (
            <div className="mt-4 rounded-card border border-line bg-card p-6 text-sm text-muted-foreground">
              <p>{t('portal.emptyProjects')}</p>
              <Link to="/portal/new-request" className="mt-3 inline-flex text-accent-text underline">
                {t('portal.newRequest')}
              </Link>
            </div>
          ) : null}
          {projectsQuery.data && projectsQuery.data.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-2">
              {projectsQuery.data.map((project) => (
                <Link
                  key={project.id}
                  to={`/portal/projects/${project.id}`}
                  className="group rounded-card border border-line bg-card p-5 transition-colors hover:border-line-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs text-muted-foreground">{t('portal.project')}</p>
                      <h3 className="mt-1 text-lg font-semibold group-hover:text-accent-text">
                        {project.title}
                      </h3>
                    </div>
                    <span className="rounded-full border border-line px-2.5 py-1 text-xs text-muted-foreground">
                      {t(`portal.statusLabels.${project.status}`, { defaultValue: project.status })}
                    </span>
                  </div>
                  {project.description ? (
                    <p className="mt-3 line-clamp-2 text-sm text-muted-foreground">
                      {project.description}
                    </p>
                  ) : null}
                  <p className="mt-4 text-xs text-muted-foreground">
                    {dateFormatter.format(new Date(project.updated_at))}
                  </p>
                </Link>
              ))}
            </div>
          ) : null}
        </div>
      </section>

      <section className="mt-10" aria-labelledby="portal-notifications-heading">
        <div className="flex items-center gap-2">
          <Bell aria-hidden="true" className="size-5 text-accent-text" />
          <h2 id="portal-notifications-heading" className="text-xl font-semibold">
            {t('portal.notifications')}
          </h2>
        </div>
        <div className="mt-4">
          <ContentState
            loading={notificationsQuery.isPending}
            error={notificationsQuery.isError}
            empty={false}
          />
          {notificationsQuery.data?.length === 0 ? (
            <p className="mt-4 rounded-card border border-line bg-card p-5 text-sm text-muted-foreground">
              {t('portal.noNotifications')}
            </p>
          ) : null}
          {notificationsQuery.data && notificationsQuery.data.length > 0 ? (
            <ul className="space-y-3">
              {notificationsQuery.data.map((notification) => (
                <li
                  key={notification.id}
                  className={`flex flex-col gap-3 rounded-card border border-line bg-card p-4 sm:flex-row sm:items-center sm:justify-between ${notification.read_at ? 'opacity-75' : ''}`}
                >
                  <div>
                    <p className="font-medium">
                      {i18n.resolvedLanguage === 'ar'
                        ? notification.title_ar || notification.title
                        : notification.title_en || notification.title}
                    </p>
                    {notification.body ? (
                      <p className="mt-1 text-sm text-muted-foreground">{notification.body}</p>
                    ) : null}
                    <time className="mt-2 block text-xs text-muted-foreground">
                      {dateFormatter.format(new Date(notification.created_at))}
                    </time>
                  </div>
                  {!notification.read_at ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled={markReadMutation.isPending}
                      onClick={() => markReadMutation.mutate(notification.id)}
                    >
                      {t('portal.markRead')}
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </section>
    </PortalFrame>
  )
}
