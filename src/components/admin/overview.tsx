import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'

import { ContentState } from '@/components/content/content-state'
import {
  fetchAdminLeads,
  fetchAdminOverviewCounts,
} from '@/lib/supabase/admin'

const LEAD_STATUS_KEYS: Record<string, string> = {
  new: 'admin.statusLabels.new',
  contacted: 'admin.statusLabels.contacted',
  in_progress: 'admin.statusLabels.in_progress',
  closed: 'admin.statusLabels.closed',
}

export function AdminOverview() {
  const { t } = useTranslation()
  const countsQuery = useQuery({
    queryKey: ['admin-overview-counts'],
    queryFn: fetchAdminOverviewCounts,
  })
  const leadsQuery = useQuery({
    queryKey: ['admin-leads'],
    queryFn: fetchAdminLeads,
  })
  const leads = leadsQuery.data ?? []
  const byStatus = Object.fromEntries(
    Object.keys(LEAD_STATUS_KEYS).map((status) => [
      status,
      leads.filter((lead) => lead.status === status).length,
    ]),
  )
  const maxCount = Math.max(1, ...Object.values(byStatus))

  return (
    <section>
      <h1 className="text-2xl font-semibold">{t('admin.welcome')}</h1>
      <ContentState
        loading={countsQuery.isPending}
        error={countsQuery.isError}
        empty={false}
      />
      {countsQuery.data ? (
        <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {([
            ['leads', 'admin.totalLeads'],
            ['clients', 'admin.totalClients'],
            ['projects', 'admin.totalProjects'],
            ['messages', 'admin.totalMessages'],
          ] as const).map(([key, label]) => (
            <article key={key} className="rounded-card border border-line bg-card p-5">
              <p className="text-sm text-muted-foreground">{t(label)}</p>
              <p className="mt-2 text-3xl font-semibold tabular-nums">
                {countsQuery.data[key]}
              </p>
            </article>
          ))}
        </div>
      ) : null}

      <section className="mt-7 rounded-card border border-line bg-card p-5" aria-labelledby="admin-status-chart">
        <h2 id="admin-status-chart" className="text-lg font-semibold">
          {t('admin.leadsByStatus')}
        </h2>
        <ContentState loading={leadsQuery.isPending} error={leadsQuery.isError} empty={false} />
        {leadsQuery.data ? (
          <div className="mt-5 space-y-4" role="img" aria-label={t('admin.leadsByStatus')}>
            {Object.entries(LEAD_STATUS_KEYS).map(([status, label]) => {
              const count = byStatus[status] ?? 0
              return (
                <div key={status} className="grid grid-cols-[7rem_minmax(0,1fr)_2rem] items-center gap-3 text-sm sm:grid-cols-[9rem_minmax(0,1fr)_2rem]">
                  <span>{t(label)}</span>
                  <div className="h-3 overflow-hidden rounded-full bg-background">
                    <div
                      className="h-full rounded-full bg-gate-violet transition-[width]"
                      style={{ width: `${(count / maxCount) * 100}%` }}
                    />
                  </div>
                  <span className="text-end tabular-nums">{count}</span>
                </div>
              )
            })}
          </div>
        ) : null}
      </section>
    </section>
  )
}
