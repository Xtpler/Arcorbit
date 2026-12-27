import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  BellOff,
  CheckCircle2,
  CircleAlert,
  FolderKanban,
  HeartPulse,
  Inbox,
  Mail,
  MessageSquare,
  Minus,
  PenLine,
  Plus,
  RefreshCw,
  Send,
  Wrench,
} from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import {
  AdminBadge,
  AdminConfirmDialog,
  AdminQueryState,
  AdminSkeleton,
} from '@/components/admin/admin-ui'
import { formatDate as formatWesternDate } from '@/lib/format'
import { Button } from '@/components/ui/button'
import {
  fetchAdminOverview,
  fetchAdminSettings,
  invokeAdminHealth,
  saveAdminSetting,
} from '@/lib/supabase/admin'
import { cn } from '@/lib/utils'
import type { Json, ProjectRequestStatus } from '@/lib/supabase/database.types'

const LEAD_STATUSES: ProjectRequestStatus[] = ['new', 'contacted', 'in_progress', 'closed']
const DAY = 24 * 60 * 60 * 1000

function formatDate(value: string, locale: string, withTime = false): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return formatWesternDate(date, locale, withTime
    ? { dateStyle: 'medium', timeStyle: 'short' }
    : { dateStyle: 'medium' })
}

function TrendPill({
  direction,
  label,
  neutralLabel,
}: {
  direction: 'up' | 'down' | 'flat'
  label: string
  neutralLabel: string
}) {
  const Icon = direction === 'up' ? ArrowUpRight : direction === 'down' ? ArrowDownRight : Minus
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold',
        direction === 'up' && 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
        direction === 'down' && 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300',
        direction === 'flat' && 'border-line bg-card-strong text-muted-foreground',
      )}
    >
      <Icon aria-hidden="true" className="size-3" />
      {direction === 'flat' ? neutralLabel : label}
    </span>
  )
}

function weekComparison(thisWeek: number, lastWeek: number) {
  if (lastWeek === 0) {
    if (thisWeek === 0) return { direction: 'flat' as const, label: '' }
    return { direction: 'up' as const, label: `+${thisWeek}` }
  }
  const change = Math.round(((thisWeek - lastWeek) / lastWeek) * 100)
  if (change === 0) return { direction: 'flat' as const, label: '0%' }
  return {
    direction: change > 0 ? ('up' as const) : ('down' as const),
    label: `${change > 0 ? '+' : ''}${change}%`,
  }
}

interface OverviewProps {
  userId: string
  onSelect: (id: string, params?: Record<string, string>) => void
}

export function AdminOverview({ userId, onSelect }: OverviewProps) {
  const { t, i18n } = useTranslation()
  const queryClient = useQueryClient()
  const locale = i18n.resolvedLanguage === 'ar' ? 'ar' : 'en'
  const overviewQuery = useQuery({
    queryKey: ['admin-overview', userId],
    queryFn: () => fetchAdminOverview(userId),
    refetchInterval: 60_000,
  })
  const healthQuery = useQuery({
    queryKey: ['admin-health'],
    queryFn: invokeAdminHealth,
    retry: false,
    staleTime: 60_000,
  })
  const settingsQuery = useQuery({
    queryKey: ['admin-settings'],
    queryFn: fetchAdminSettings,
    staleTime: 60_000,
  })
  const maintenanceOn = settingsQuery.data?.find((row) => row.key === 'maintenance_mode')?.value === true
  const [confirmMaintenance, setConfirmMaintenance] = useState(false)

  const maintenanceMutation = useMutation({
    mutationFn: (next: boolean) => saveAdminSetting('maintenance_mode', next as Json),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-settings'] }),
        queryClient.invalidateQueries({ queryKey: ['site-setting', 'maintenance_mode'] }),
      ])
      setConfirmMaintenance(false)
      toast.success(t('adminApp.overview.maintenanceUpdated'))
    },
    onError: () => toast.error(t('adminApp.settings.saveFailed')),
  })

  const data = overviewQuery.data
  const now = overviewQuery.dataUpdatedAt
  const weekAgo = now - 7 * DAY
  const twoWeeksAgo = now - 14 * DAY
  const dayAgo = now - DAY

  if (overviewQuery.isPending) return <AdminQueryState loading error={false} empty={false}><span /></AdminQueryState>
  if (overviewQuery.isError || !data) {
    return (
      <AdminQueryState
        loading={false}
        error
        empty={false}
        onRetry={() => void overviewQuery.refetch()}
      >
        <span />
      </AdminQueryState>
    )
  }

  const requestsThisWeek = data.requests.filter((item) => item.created_at >= new Date(weekAgo).toISOString()).length
  const requestsLastWeek = data.requests.filter((item) => {
    const created = item.created_at
    return created >= new Date(twoWeeksAgo).toISOString() && created < new Date(weekAgo).toISOString()
  }).length
  const requestTrend = weekComparison(requestsThisWeek, requestsLastWeek)

  const openProjects = data.projects.filter((project) => project.status !== 'completed')
  const projectsThisWeek = data.projects.filter((project) => project.created_at >= new Date(weekAgo).toISOString()).length
  const projectsLastWeek = data.projects.filter((project) => {
    const created = project.created_at
    return created >= new Date(twoWeeksAgo).toISOString() && created < new Date(weekAgo).toISOString()
  }).length
  const projectTrend = weekComparison(projectsThisWeek, projectsLastWeek)

  const convertedCount = data.requests.filter((item) => Boolean(item.converted_project_id)).length
  const conversionReady = data.requests.length >= 5
  const conversionRate = conversionReady ? Math.round((convertedCount / data.requests.length) * 100) : 0

  const staleNewRequests = data.requests.filter(
    (item) => item.status === 'new' && item.created_at < new Date(dayAgo).toISOString(),
  )
  const unhandledContact = data.contactMessages.filter((item) => !item.handled_at && !item.spam)

  const attentionItems: Array<{
    key: string
    icon: typeof Inbox
    label: string
    action: () => void
  }> = []
  if (staleNewRequests.length > 0) {
    attentionItems.push({
      key: 'stale',
      icon: Inbox,
      label: t('adminApp.overview.attentionStale', { count: staleNewRequests.length }),
      action: () => onSelect('leads', { focus: staleNewRequests[0].id }),
    })
  }
  if (data.unreadMessagesCount > 0) {
    attentionItems.push({
      key: 'messages',
      icon: MessageSquare,
      label: t('adminApp.overview.attentionUnread', { count: data.unreadMessagesCount }),
      action: () => onSelect('messages'),
    })
  }
  if (unhandledContact.length > 0) {
    attentionItems.push({
      key: 'contact',
      icon: Mail,
      label: t('adminApp.overview.attentionContact', { count: unhandledContact.length }),
      action: () => onSelect('contact_messages'),
    })
  }
  if (data.failedDeliveriesLast24h > 0) {
    attentionItems.push({
      key: 'deliveries',
      icon: BellOff,
      label: t('adminApp.overview.attentionDeliveries', { count: data.failedDeliveriesLast24h }),
      action: () => onSelect('notifications'),
    })
  }
  if (data.errorsLast24h > 0) {
    attentionItems.push({
      key: 'errors',
      icon: AlertTriangle,
      label: t('adminApp.overview.attentionErrors', { count: data.errorsLast24h }),
      action: () => onSelect('errors'),
    })
  }

  const pipeline = LEAD_STATUSES.map((status) => ({
    status,
    count: data.requests.filter((item) => item.status === status).length,
  }))
  const pipelineTotal = data.requests.length

  const activity = [
    ...data.auditLog.map((item) => ({
      id: `audit-${item.id}`,
      at: item.changed_at,
      title: t(`adminApp.overview.audit${item.action === 'INSERT' ? 'Insert' : item.action === 'UPDATE' ? 'Update' : 'Delete'}`, { table: item.table_name }),
      detail: item.table_name,
    })),
    ...data.notifications.map((item) => ({
      id: `notif-${item.id}`,
      at: item.created_at,
      title: locale === 'ar' ? (item.title_ar || item.title) : (item.title_en || item.title),
      detail: item.body,
    })),
  ].sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 8)

  const recentRequests = data.requests.slice(0, 5)
  const isEmpty = data.requests.length === 0 && data.projects.length === 0 && data.clientsCount === 0 && data.contactMessages.length === 0

  const health = healthQuery.data
  const healthRows = health
    ? [
        { key: 'db', label: t('adminApp.overview.healthDatabase'), ok: health.databaseReachable, configured: true },
        { key: 'turnstile', label: t('adminApp.overview.healthTurnstile'), ok: health.turnstileConfigured, configured: health.turnstileConfigured },
        { key: 'gemini', label: `${t('adminApp.overview.healthGemini')}${health.geminiModel && health.geminiModel !== 'not_configured' ? ` · ${health.geminiModel}` : ''}`, ok: health.geminiConfigured, configured: health.geminiConfigured },
        { key: 'telegram', label: t('adminApp.overview.healthTelegram'), ok: health.telegramConfigured, configured: health.telegramConfigured },
        { key: 'webhook', label: t('adminApp.overview.healthWebhook'), ok: health.webhookConfigured, configured: health.webhookConfigured },
        { key: 'email', label: t('adminApp.overview.healthEmail'), ok: health.emailConfigured, configured: health.emailConfigured },
      ]
    : []

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t('adminApp.overview.title')}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{t('adminApp.overview.subtitle')}</p>
        </div>
        <Button type="button" variant="secondary" className="min-h-11" onClick={() => void overviewQuery.refetch()}>
          <RefreshCw aria-hidden="true" className={cn('size-4', overviewQuery.isFetching && 'animate-spin motion-reduce:animate-none')} />
          {t('adminApp.health.refresh')}
        </Button>
      </header>

      {isEmpty ? (
        <section className="rounded-card border border-dashed border-line bg-card p-6 text-center">
          <span className="mx-auto inline-flex size-12 items-center justify-center rounded-full border border-line bg-background text-accent-text">
            <Plus aria-hidden="true" className="size-5" />
          </span>
          <h3 className="mt-3 text-lg font-semibold">{t('adminApp.overview.emptyTitle')}</h3>
          <p className="mx-auto mt-1 max-w-lg text-sm text-muted-foreground">{t('adminApp.overview.emptyHint')}</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Button type="button" className="min-h-11" onClick={() => onSelect('leads')}>
              {t('adminApp.overview.emptyNewRequest')}
            </Button>
            <Button type="button" variant="secondary" className="min-h-11" onClick={() => onSelect('projects', { action: 'new' })}>
              {t('adminApp.overview.emptyNewProject')}
            </Button>
          </div>
        </section>
      ) : null}

      <section aria-label={t('adminApp.overview.title')} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label={t('adminApp.overview.newRequests')}
          value={data.requests.filter((item) => item.status === 'new').length}
          hint={t('adminApp.overview.newRequestsHint')}
          trend={(
            <>
              <TrendPill direction={requestTrend.direction} label={`${requestTrend.label} ${t('adminApp.overview.vsLastWeek')}`} neutralLabel={t('adminApp.overview.flat')} />
              <span className="text-xs text-muted-foreground">{requestTrend.direction !== 'flat' ? `${requestTrend.label} ${t('adminApp.overview.vsLastWeek')}` : t('adminApp.overview.vsLastWeek')}</span>
            </>
          )}
        />
        <KpiCard
          label={t('adminApp.overview.openProjects')}
          value={openProjects.length}
          hint={t('adminApp.overview.openProjectsHint')}
          trend={(
            <>
              <TrendPill direction={projectTrend.direction} label={projectTrend.label} neutralLabel={t('adminApp.overview.flat')} />
              <span className="text-xs text-muted-foreground">{t('adminApp.overview.newThisWeek')}: {projectsThisWeek}</span>
            </>
          )}
        />
        <KpiCard
          label={t('adminApp.overview.unreadMessages')}
          value={data.unreadMessagesCount}
          hint={t('adminApp.overview.unreadMessagesHint')}
          trend={(
            <span className="text-xs text-muted-foreground">
              {data.unreadMessagesRecent} {t('adminApp.overview.inLast24h')}
            </span>
          )}
        />
        <KpiCard
          label={t('adminApp.overview.conversion')}
          value={conversionReady ? `${conversionRate}%` : '—'}
          hint={conversionReady ? t('adminApp.overview.conversionHint') : t('adminApp.overview.conversionLocked')}
          trend={conversionReady ? (
            <span className="text-xs text-muted-foreground">{convertedCount} / {data.requests.length}</span>
          ) : null}
        />
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <section className="rounded-card border border-line bg-card p-4 sm:p-5" aria-labelledby="needs-attention-heading">
          <div className="flex items-center justify-between gap-2">
            <h3 id="needs-attention-heading" className="text-lg font-semibold">{t('adminApp.overview.needsAttention')}</h3>
            <span className="text-xs text-muted-foreground">{attentionItems.length}</span>
          </div>
          {attentionItems.length === 0 ? (
            <div className="mt-4 flex items-center gap-3 rounded-button border border-line bg-background px-3 py-4">
              <CheckCircle2 aria-hidden="true" className="size-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <p className="text-sm text-muted-foreground">{t('adminApp.overview.noAttention')}</p>
            </div>
          ) : (
            <ul className="mt-3 space-y-2">
              {attentionItems.map((item) => {
                const Icon = item.icon
                return (
                  <li key={item.key}>
                    <button
                      type="button"
                      onClick={item.action}
                      className="flex min-h-12 w-full items-center gap-3 rounded-button border border-line bg-background px-3 py-2.5 text-start text-sm hover:border-line-strong hover:bg-card-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-button border border-line bg-card text-accent-text">
                        <Icon aria-hidden="true" className="size-4" />
                      </span>
                      <span className="min-w-0 flex-1">{item.label}</span>
                      <span aria-hidden="true" className="text-muted-foreground">←</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        <section className="rounded-card border border-line bg-card p-4 sm:p-5" aria-labelledby="pipeline-heading">
          <h3 id="pipeline-heading" className="text-lg font-semibold">{t('adminApp.overview.pipeline')}</h3>
          {pipelineTotal === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">{t('adminApp.overview.pipelineEmpty')}</p>
          ) : (
            <div className="mt-4 space-y-3">
              <div className="flex h-2.5 overflow-hidden rounded-full bg-background" role="img" aria-label={t('adminApp.overview.pipeline')}>
                {pipeline.map((row, index) => {
                  const width = pipelineTotal > 0 ? (row.count / pipelineTotal) * 100 : 0
                  if (width === 0) return null
                  const colors = ['bg-primary', 'bg-accent', 'bg-ring', 'bg-muted-foreground']
                  return (
                    <span
                      key={row.status}
                      aria-hidden="true"
                      className={colors[index]}
                      style={{ width: `${width}%` }}
                    />
                  )
                })}
              </div>
              <ul className="grid grid-cols-2 gap-2">
                {pipeline.map((row) => (
                  <li key={row.status} className="flex items-center justify-between gap-2 rounded-button border border-line bg-background px-3 py-2 text-sm">
                    <span className="flex min-w-0 items-center gap-2">
                      <span aria-hidden="true" className={cn('size-2 shrink-0 rounded-full', row.status === 'new' ? 'bg-primary' : row.status === 'contacted' ? 'bg-accent' : row.status === 'in_progress' ? 'bg-ring' : 'bg-muted-foreground')} />
                      <span className="truncate">{t(`adminApp.leadStatuses.${row.status}`)}</span>
                    </span>
                    <span className="font-semibold tabular-nums">{row.count}</span>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => onSelect('leads')}
                className="min-h-11 rounded-button text-sm font-medium text-accent-text hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {t('adminApp.overview.viewAll')}
              </button>
            </div>
          )}
        </section>
      </div>

      <section className="rounded-card border border-line bg-card p-4 sm:p-5" aria-labelledby="recent-requests-heading">
        <div className="flex items-center justify-between gap-2">
          <h3 id="recent-requests-heading" className="text-lg font-semibold">{t('adminApp.overview.recentRequests')}</h3>
          <button
            type="button"
            onClick={() => onSelect('leads')}
            className="min-h-11 rounded-button px-2 text-sm font-medium text-accent-text hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {t('adminApp.overview.viewAll')}
          </button>
        </div>
        {recentRequests.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">{t('adminApp.overview.recentRequestsEmpty')}</p>
        ) : (
          <>
            <div className="mt-3 hidden overflow-x-auto md:block">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-line text-xs text-muted-foreground">
                    <th scope="col" className="py-2 pe-3 text-start font-medium">{t('adminApp.leads.name')}</th>
                    <th scope="col" className="py-2 pe-3 text-start font-medium">{t('adminApp.leads.service')}</th>
                    <th scope="col" className="py-2 pe-3 text-start font-medium">{t('adminApp.leads.status')}</th>
                    <th scope="col" className="py-2 pe-3 text-start font-medium">{t('adminApp.leads.received')}</th>
                    <th scope="col" className="py-2 text-end font-medium">{t('adminApp.actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {recentRequests.map((request) => (
                    <tr key={request.id} className="border-b border-line last:border-0">
                      <td className="py-2.5 pe-3">
                        <p className="font-medium">{request.name}</p>
                        <p dir="ltr" className="text-xs text-muted-foreground">{request.email ?? '—'}</p>
                      </td>
                      <td className="py-2.5 pe-3">{request.service || t('adminApp.leads.unknownService')}</td>
                      <td className="py-2.5 pe-3">
                        <AdminBadge tone={request.status === 'new' ? 'violet' : request.status === 'in_progress' ? 'cyan' : 'neutral'}>
                          {t(`adminApp.leadStatuses.${request.status}`)}
                        </AdminBadge>
                      </td>
                      <td className="whitespace-nowrap py-2.5 pe-3 text-xs text-muted-foreground">
                        {formatDate(request.created_at, locale)}
                      </td>
                      <td className="py-2.5 text-end">
                        <Button type="button" size="sm" variant="secondary" className="min-h-10" onClick={() => onSelect('leads', { focus: request.id })}>
                          {t('adminApp.leads.openDetails')}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="mt-3 space-y-2 md:hidden">
              {recentRequests.map((request) => (
                <li key={request.id}>
                  <button
                    type="button"
                    onClick={() => onSelect('leads', { focus: request.id })}
                    className="block min-h-11 w-full rounded-card border border-line bg-background p-3 text-start hover:bg-card-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="flex items-start justify-between gap-2">
                      <span className="font-medium">{request.name}</span>
                      <AdminBadge tone={request.status === 'new' ? 'violet' : 'neutral'}>
                        {t(`adminApp.leadStatuses.${request.status}`)}
                      </AdminBadge>
                    </span>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      {request.service || t('adminApp.leads.unknownService')} · {formatDate(request.created_at, locale)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section className="rounded-card border border-line bg-card p-4 sm:p-5" aria-labelledby="quick-actions-heading">
          <h3 id="quick-actions-heading" className="text-lg font-semibold">{t('adminApp.overview.quickActions')}</h3>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <Button type="button" className="min-h-12 justify-start" onClick={() => onSelect('projects', { action: 'new' })}>
              <FolderKanban aria-hidden="true" className="size-4" />
              {t('adminApp.overview.quickNewProject')}
            </Button>
            <Button type="button" variant="secondary" className="min-h-12 justify-start" onClick={() => onSelect('projects', { action: 'update' })}>
              <Send aria-hidden="true" className="size-4" />
              {t('adminApp.overview.quickSendUpdate')}
            </Button>
            <Button type="button" variant="secondary" className="min-h-12 justify-start" onClick={() => onSelect('blog_posts', { action: 'new' })}>
              <PenLine aria-hidden="true" className="size-4" />
              {t('adminApp.overview.quickAddPost')}
            </Button>
            <Button
              type="button"
              variant="secondary"
              className="min-h-12 justify-start"
              disabled={settingsQuery.isPending || maintenanceMutation.isPending}
              onClick={() => setConfirmMaintenance(true)}
            >
              <Wrench aria-hidden="true" className="size-4" />
              {t('adminApp.overview.quickToggleMaintenance', { state: maintenanceOn ? t('adminApp.overview.off') : t('adminApp.overview.on') })}
            </Button>
          </div>
        </section>

        <section className="rounded-card border border-line bg-card p-4 sm:p-5" aria-labelledby="activity-heading">
          <h3 id="activity-heading" className="flex items-center gap-2 text-lg font-semibold">
            <Activity aria-hidden="true" className="size-4 text-accent-text" />
            {t('adminApp.overview.activity')}
          </h3>
          {activity.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">{t('adminApp.overview.activityEmpty')}</p>
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {activity.map((item) => (
                <li key={item.id} className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{item.title}</p>
                    {item.detail ? <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{item.detail}</p> : null}
                  </div>
                  <time className="shrink-0 whitespace-nowrap text-[11px] text-muted-foreground">
                    {formatDate(item.at, locale, true)}
                  </time>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="rounded-card border border-line bg-card p-4 sm:p-5" aria-labelledby="health-card-heading">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 id="health-card-heading" className="flex items-center gap-2 text-lg font-semibold">
            <HeartPulse aria-hidden="true" className="size-4 text-accent-text" />
            {t('adminApp.overview.systemHealth')}
          </h3>
          <Button type="button" size="sm" variant="ghost" className="min-h-11" onClick={() => onSelect('health')}>
            {t('adminApp.nav.health')}
          </Button>
        </div>
        {healthQuery.isPending ? (
          <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3" role="status" aria-live="polite">
            <span className="sr-only">{t('adminApp.loading')}</span>
            {Array.from({ length: 6 }).map((_, index) => <AdminSkeleton key={index} className="h-11" />)}
          </div>
        ) : healthQuery.isError || !health ? (
          <div role="alert" className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-button border border-line bg-background px-3 py-3 text-sm">
            <span className="flex items-center gap-2 text-muted-foreground">
              <CircleAlert aria-hidden="true" className="size-4 text-accent-text" />
              {t('adminApp.overview.healthUnavailable')}
            </span>
            <Button type="button" size="sm" variant="secondary" className="min-h-11" onClick={() => void healthQuery.refetch()}>
              {t('adminApp.retry')}
            </Button>
          </div>
        ) : (
          <>
            <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {healthRows.map((row) => (
                <div key={row.key} className="flex items-center justify-between gap-2 rounded-button border border-line bg-background px-3 py-2.5 text-sm">
                  <span className="min-w-0 truncate">{row.label}</span>
                  <AdminBadge tone={row.ok ? 'success' : row.configured ? 'danger' : 'neutral'}>
                    {row.ok ? t('adminApp.configured') : t('adminApp.notConfigured')}
                  </AdminBadge>
                </div>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-xs text-muted-foreground">
              <span>{t('adminApp.overview.healthChecked', { time: formatDate(health.checkedAt, locale, true) })}</span>
              <span>{t('adminApp.overview.healthLastSuccess')}: {health.lastNotifySuccessAt ? formatDate(health.lastNotifySuccessAt, locale, true) : t('adminApp.never')}</span>
              <span>{t('adminApp.overview.healthLastFailure')}: {health.lastNotifyFailureAt ? formatDate(health.lastNotifyFailureAt, locale, true) : t('adminApp.never')}</span>
            </div>
          </>
        )}
      </section>

      <AdminConfirmDialog
        open={confirmMaintenance}
        title={t('adminApp.overview.maintenanceConfirmTitle')}
        message={t(maintenanceOn ? 'adminApp.overview.maintenanceConfirmOff' : 'adminApp.overview.maintenanceConfirmOn')}
        confirmLabel={t(maintenanceOn ? 'adminApp.settings.disableMaintenance' : 'adminApp.settings.enableMaintenance')}
        busy={maintenanceMutation.isPending}
        onCancel={() => setConfirmMaintenance(false)}
        onConfirm={() => maintenanceMutation.mutate(!maintenanceOn)}
      />
    </div>
  )
}

function KpiCard({
  label,
  value,
  hint,
  trend,
}: {
  label: string
  value: number | string
  hint: string
  trend?: ReactNode
}) {
  return (
    <article className="rounded-card border border-line bg-card p-4 sm:p-5">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-2 text-3xl font-semibold tabular-nums tracking-tight">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
      {trend ? <div className="mt-3 flex flex-wrap items-center gap-2">{trend}</div> : null}
    </article>
  )
}