import { useQuery } from '@tanstack/react-query'
import { Activity, CheckCircle2, RefreshCw, XCircle } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { formatDate as formatWesternDate } from '@/lib/format'
import { AdminBadge, AdminPageSkeleton } from '@/components/admin/admin-ui'
import { Button } from '@/components/ui/button'
import { invokeAdminHealth } from '@/lib/supabase/admin'
import type { AdminHealth } from '@/lib/supabase/admin'

function formatDate(value: string | null, locale: string, neverLabel: string): string {
  if (!value) return neverLabel
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return neverLabel
  return formatWesternDate(date, locale)
}

interface HealthRow {
  key: string
  label: string
  ok: boolean
  value: string
}

export function AdminHealthSection() {
  const { t, i18n } = useTranslation()
  const locale = i18n.resolvedLanguage === 'ar' ? 'ar' : 'en'

  const query = useQuery({
    queryKey: ['admin-health'],
    queryFn: invokeAdminHealth,
    retry: false,
    staleTime: 30_000,
  })

  const health: AdminHealth | undefined = query.data
  const configured = t('adminApp.health.configured')
  const notConfigured = t('adminApp.health.notConfigured')

  const rows: HealthRow[] = health
    ? [
        {
          key: 'database',
          label: t('adminApp.health.database'),
          ok: health.databaseReachable,
          value: health.databaseReachable ? t('adminApp.health.databaseOk') : t('adminApp.health.databaseDown'),
        },
        {
          key: 'turnstile',
          label: t('adminApp.health.turnstile'),
          ok: health.turnstileConfigured,
          value: health.turnstileConfigured ? configured : notConfigured,
        },
        {
          key: 'gemini',
          label: t('adminApp.health.gemini'),
          ok: health.geminiConfigured,
          value: health.geminiConfigured
            ? `${configured} · ${health.geminiModel || '—'}`
            : notConfigured,
        },
        {
          key: 'telegram',
          label: t('adminApp.health.telegram'),
          ok: health.telegramConfigured,
          value: health.telegramConfigured ? configured : notConfigured,
        },
        {
          key: 'webhook',
          label: t('adminApp.health.webhook'),
          ok: health.webhookConfigured,
          value: health.webhookConfigured ? configured : notConfigured,
        },
        {
          key: 'email',
          label: t('adminApp.health.email'),
          ok: health.emailConfigured,
          value: health.emailConfigured ? configured : notConfigured,
        },
      ]
    : []

  const coreOk = Boolean(health && health.databaseReachable && health.turnstileConfigured && health.geminiConfigured)
  const anyChannel = Boolean(health && (health.telegramConfigured || health.webhookConfigured || health.emailConfigured))
  const allGood = coreOk && anyChannel
  const channelRows = rows.filter((row) => ['telegram', 'webhook', 'email'].includes(row.key))

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t('adminApp.health.title')}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{t('adminApp.health.subtitle')}</p>
        </div>
        <Button
          type="button"
          variant="secondary"
          className="min-h-11"
          disabled={query.isFetching}
          onClick={() => void query.refetch()}
        >
          <RefreshCw aria-hidden="true" className={`size-4 ${query.isFetching ? 'animate-spin' : ''}`} />
          {query.isFetching ? t('adminApp.loading') : t('adminApp.health.refresh')}
        </Button>
      </header>

      {query.isPending ? (
        <AdminPageSkeleton />
      ) : query.isError || !health ? (
        <section role="alert" className="rounded-card border border-line bg-card p-5">
          <div className="flex items-start gap-3">
            <XCircle aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-red-500" />
            <div>
              <h3 className="font-semibold">{t('adminApp.health.unavailable')}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{t('adminApp.health.unavailableHint')}</p>
              <Button type="button" size="sm" variant="secondary" className="mt-3 min-h-10" onClick={() => void query.refetch()}>
                {t('adminApp.retry')}
              </Button>
            </div>
          </div>
        </section>
      ) : (
        <>
          <section
            className={`flex flex-wrap items-center justify-between gap-3 rounded-card border p-4 ${
              allGood ? 'border-emerald-500/40 bg-emerald-500/10' : 'border-amber-500/40 bg-amber-500/10'
            }`}
          >
            <div className="flex items-start gap-3">
              {allGood
                ? <CheckCircle2 aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-emerald-500" />
                : <Activity aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-amber-500" />}
              <div>
                <h3 className="font-semibold">{t('adminApp.health.summary')}</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {t(allGood ? 'adminApp.health.summaryOk' : 'adminApp.health.summaryAttention')}
                </p>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              {t('adminApp.health.checkedAt', { time: formatDate(health.checkedAt, locale, t('adminApp.health.never')) })}
            </p>
          </section>

          <section className="rounded-card border border-line bg-card p-4 sm:p-5">
            <ul className="divide-y divide-line">
              {rows.map((row) => (
                <li key={row.key} className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0">
                  <span className="flex items-center gap-2 text-sm font-medium">
                    {row.ok
                      ? <CheckCircle2 aria-hidden="true" className="size-4 shrink-0 text-emerald-500" />
                      : <XCircle aria-hidden="true" className="size-4 shrink-0 text-red-500" />}
                    {row.label}
                  </span>
                  <span className="flex items-center gap-2">
                    <AdminBadge tone={row.ok ? 'success' : row.key === 'database' ? 'danger' : 'warning'}>
                      {row.value}
                    </AdminBadge>
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-card border border-line bg-card p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {t('adminApp.health.lastSuccess')}
              </h3>
              <p className="mt-2 text-sm font-medium">
                {formatDate(health.lastNotifySuccessAt, locale, t('adminApp.health.never'))}
              </p>
            </div>
            <div className="rounded-card border border-line bg-card p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {t('adminApp.health.lastFailure')}
              </h3>
              <p className="mt-2 text-sm font-medium">
                {formatDate(health.lastNotifyFailureAt, locale, t('adminApp.health.never'))}
              </p>
            </div>
          </section>

          {channelRows.some((row) => !row.ok) ? (
            <p className="text-xs text-muted-foreground">{t('adminApp.health.summaryAttention')}</p>
          ) : null}
          <p className="text-xs text-muted-foreground">{t('adminApp.health.safeNote')}</p>
        </>
      )}
    </div>
  )
}
