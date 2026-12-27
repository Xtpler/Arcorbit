import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, ExternalLink, RotateCcw, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'

import { formatDate as formatWesternDate } from '@/lib/format'
import { AdminBadge, AdminQueryState, adminInputClass } from '@/components/admin/admin-ui'
import { Button } from '@/components/ui/button'
import { fetchAdminErrorLogs, setAdminErrorGroupResolved } from '@/lib/supabase/admin'
import type { ErrorLogRow } from '@/lib/supabase/database.types'

interface ErrorGroup {
  key: string
  route: string
  message: string
  count: number
  firstSeen: string
  lastSeen: string
  resolved: boolean
  refCodes: string[]
}

function formatDate(value: string, locale: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return formatWesternDate(date, locale)
}

function groupErrors(rows: ErrorLogRow[]): ErrorGroup[] {
  const map = new Map<string, ErrorGroup>()
  const refs = new Map<string, Set<string>>()
  for (const row of rows) {
    const key = `${row.route}\u0000${row.message}`
    const existing = map.get(key)
    if (existing) {
      existing.count += 1
      if (row.created_at < existing.firstSeen) existing.firstSeen = row.created_at
      if (row.created_at > existing.lastSeen) existing.lastSeen = row.created_at
      if (!row.resolved) existing.resolved = false
      if (row.ref_code) refs.get(key)?.add(row.ref_code)
    } else {
      map.set(key, {
        key,
        route: row.route,
        message: row.message,
        count: 1,
        firstSeen: row.created_at,
        lastSeen: row.created_at,
        resolved: row.resolved,
        refCodes: [],
      })
      refs.set(key, new Set(row.ref_code ? [row.ref_code] : []))
    }
  }
  return [...map.values()]
    .map((group) => ({ ...group, refCodes: [...(refs.get(group.key) ?? [])].slice(0, 6) }))
    .sort((a, b) => b.lastSeen.localeCompare(a.lastSeen))
}

export function ErrorsManager() {
  const { t, i18n } = useTranslation()
  const queryClient = useQueryClient()
  const locale = i18n.resolvedLanguage === 'ar' ? 'ar' : 'en'
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<'all' | 'open' | 'resolved'>('all')

  const query = useQuery({ queryKey: ['admin-errors'], queryFn: fetchAdminErrorLogs })
  const rows = useMemo(() => query.data ?? [], [query.data])
  const groups = useMemo(() => groupErrors(rows), [rows])

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return groups.filter((group) => {
      if (filter === 'open' && group.resolved) return false
      if (filter === 'resolved' && !group.resolved) return false
      if (!term) return true
      return group.message.toLowerCase().includes(term) || group.route.toLowerCase().includes(term)
    })
  }, [filter, groups, search])

  const resolveMutation = useMutation({
    mutationFn: (values: { route: string; message: string; resolved: boolean }) =>
      setAdminErrorGroupResolved(values.route, values.message, values.resolved),
    onMutate: async (values) => {
      await queryClient.cancelQueries({ queryKey: ['admin-errors'] })
      const previous = queryClient.getQueryData<ErrorLogRow[]>(['admin-errors'])
      queryClient.setQueryData<ErrorLogRow[]>(['admin-errors'], (old) =>
        (old ?? []).map((row) =>
          row.route === values.route && row.message === values.message
            ? { ...row, resolved: values.resolved }
            : row,
        ),
      )
      return { previous }
    },
    onError: (_error, _values, context) => {
      if (context?.previous) queryClient.setQueryData(['admin-errors'], context.previous)
      toast.error(t('adminApp.actionError'))
    },
    onSuccess: (_data, values) => {
      toast.success(t(values.resolved ? 'adminApp.errors.resolvedToast' : 'adminApp.errors.unresolvedToast'))
    },
    onSettled: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-errors'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-nav-counts'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-overview'] }),
      ])
    },
  })

  function isSafeInternalRoute(route: string): boolean {
    return route.startsWith('/') && !route.startsWith('//')
  }

  return (
    <div className="space-y-5">
      <header>
        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t('adminApp.errors.title')}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t('adminApp.errors.subtitle')}</p>
      </header>

      <section className="space-y-3 rounded-card border border-line bg-card p-3 sm:p-4">
        <label className="relative block">
          <span className="sr-only">{t('adminApp.errors.searchPlaceholder')}</span>
          <Search aria-hidden="true" className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t('adminApp.errors.searchPlaceholder')}
            className={`${adminInputClass} ps-9`}
          />
        </label>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div role="tablist" aria-label={t('adminApp.errors.filterAll')} className="flex flex-wrap gap-2">
            {(['all', 'open', 'resolved'] as const).map((value) => {
              const active = filter === value
              const label = value === 'all'
                ? t('adminApp.errors.filterAll')
                : value === 'open'
                  ? t('adminApp.errors.filterOpen')
                  : t('adminApp.errors.filterResolved')
              return (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(value)}
                  className={`min-h-11 rounded-button border px-3 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    active
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-line bg-background text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {label}
                </button>
              )
            })}
          </div>
          <p className="text-xs text-muted-foreground">{t('adminApp.errors.groupsCount', { count: filtered.length })}</p>
        </div>
      </section>

      <AdminQueryState
        loading={query.isPending}
        error={query.isError}
        empty={filtered.length === 0}
        onRetry={() => void query.refetch()}
        emptyTitle={groups.length === 0 ? t('adminApp.errors.emptyTitle') : t('adminApp.errors.noMatch')}
        emptyHint={groups.length === 0 ? t('adminApp.errors.emptyHint') : undefined}
      >
        <ul className="space-y-3">
          {filtered.map((group) => {
            const safeRoute = isSafeInternalRoute(group.route)
            return (
              <li key={group.key} className="rounded-card border border-line bg-card p-3 sm:p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p dir="auto" className="break-words text-sm font-semibold">{group.message}</p>
                    <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <span className="font-mono" dir="ltr">
                        {safeRoute ? group.route : t('adminApp.errors.internalRoute')}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{t('adminApp.errors.occurrences', { count: group.count })}</span>
                    </p>
                  </div>
                  <AdminBadge tone={group.resolved ? 'success' : 'danger'}>
                    {group.resolved ? t('adminApp.errors.resolved') : t('adminApp.errors.open')}
                  </AdminBadge>
                </div>

                <dl className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
                  <div className="rounded-button border border-line bg-background p-2.5">
                    <dt className="text-muted-foreground">{t('adminApp.errors.lastSeen', { time: '' }).trim()}</dt>
                    <dd className="mt-0.5 font-medium">{formatDate(group.lastSeen, locale)}</dd>
                  </div>
                  <div className="rounded-button border border-line bg-background p-2.5">
                    <dt className="text-muted-foreground">{t('adminApp.errors.firstSeen')}</dt>
                    <dd className="mt-0.5 font-medium">{formatDate(group.firstSeen, locale)}</dd>
                  </div>
                </dl>

                {group.refCodes.length > 0 ? (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span className="text-xs text-muted-foreground">{t('adminApp.errors.refCodes')}:</span>
                    {group.refCodes.map((code) => (
                      <code key={code} dir="ltr" className="rounded bg-background px-1.5 py-0.5 text-[11px] text-muted-foreground">
                        {code}
                      </code>
                    ))}
                  </div>
                ) : null}

                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    className="min-h-11"
                    disabled={resolveMutation.isPending}
                    onClick={() => resolveMutation.mutate({ route: group.route, message: group.message, resolved: !group.resolved })}
                  >
                    {group.resolved ? <RotateCcw aria-hidden="true" className="size-3.5" /> : <Check aria-hidden="true" className="size-3.5" />}
                    {resolveMutation.isPending
                      ? t('adminApp.errors.marking')
                      : t(group.resolved ? 'adminApp.errors.markUnresolved' : 'adminApp.errors.markResolved')}
                  </Button>
                  {safeRoute ? (
                    <Link
                      to={group.route}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-button px-3 text-xs font-semibold text-accent-text hover:bg-card-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <ExternalLink aria-hidden="true" className="size-3.5" />
                      {t('adminApp.errors.openRoute')}
                    </Link>
                  ) : null}
                </div>
                <p className="mt-1 text-[11px] text-muted-foreground">{t('adminApp.errors.routeHint')}</p>
              </li>
            )
          })}
        </ul>
      </AdminQueryState>
    </div>
  )
}
