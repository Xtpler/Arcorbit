import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, Inbox, Mail, RotateCcw, Search, ShieldAlert } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { formatDate as formatWesternDate } from '@/lib/format'
import { AdminBadge, AdminModal, AdminQueryState, adminInputClass } from '@/components/admin/admin-ui'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/use-auth'
import { fetchAdminContactMessages, updateAdminContactMessage } from '@/lib/supabase/admin'
import type { ContactMessageRow } from '@/lib/supabase/database.types'

type FilterState = 'all' | 'inbox' | 'handled' | 'spam'

function formatDate(value: string, locale: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return formatWesternDate(date, locale)
}

export function ContactMessagesManager({ focusId }: { focusId?: string }) {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const locale = i18n.resolvedLanguage === 'ar' ? 'ar' : 'en'
  const [filter, setFilter] = useState<FilterState>('all')
  const [search, setSearch] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(focusId ?? null)

  useEffect(() => {
    if (focusId) setSelectedId(focusId)
  }, [focusId])

  const query = useQuery({
    queryKey: ['admin-contact-messages'],
    queryFn: fetchAdminContactMessages,
  })
  const items = useMemo(() => query.data ?? [], [query.data])
  const selected = items.find((item) => item.id === selectedId) ?? null

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return items.filter((item) => {
      if (filter === 'inbox' && (item.spam || item.handled_at)) return false
      if (filter === 'handled' && (item.spam || !item.handled_at)) return false
      if (filter === 'spam' && !item.spam) return false
      if (!term) return true
      return item.name.toLowerCase().includes(term) ||
        item.contact.toLowerCase().includes(term) ||
        item.subject.toLowerCase().includes(term) ||
        item.message.toLowerCase().includes(term)
    })
  }, [filter, items, search])

  const updateMutation = useMutation({
    mutationFn: (values: { id: string; patch: Partial<Pick<ContactMessageRow, 'spam' | 'handled_at' | 'handled_by'>>; toastKey: string }) =>
      updateAdminContactMessage(values.id, values.patch),
    onMutate: async (values) => {
      await queryClient.cancelQueries({ queryKey: ['admin-contact-messages'] })
      const previous = queryClient.getQueryData<ContactMessageRow[]>(['admin-contact-messages'])
      queryClient.setQueryData<ContactMessageRow[]>(['admin-contact-messages'], (old) =>
        (old ?? []).map((item) => (item.id === values.id ? { ...item, ...values.patch } : item)),
      )
      return { previous, toastKey: values.toastKey }
    },
    onError: (_error, _values, context) => {
      if (context?.previous) queryClient.setQueryData(['admin-contact-messages'], context.previous)
      toast.error(t('adminApp.contact.actionFailed'))
    },
    onSuccess: (_data, _values, context) => {
      if (context?.toastKey) toast.success(t(context.toastKey))
    },
    onSettled: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-contact-messages'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-nav-counts'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-overview'] }),
      ])
    },
  })

  function toggleHandled(item: ContactMessageRow) {
    const handled = Boolean(item.handled_at)
    updateMutation.mutate({
      id: item.id,
      patch: {
        handled_at: handled ? null : new Date().toISOString(),
        handled_by: handled ? null : user?.id ?? null,
      },
      toastKey: handled ? 'adminApp.contact.reopenedToast' : 'adminApp.contact.handledToast',
    })
  }

  function toggleSpam(item: ContactMessageRow) {
    updateMutation.mutate({
      id: item.id,
      patch: { spam: !item.spam },
      toastKey: item.spam ? 'adminApp.contact.notSpamToast' : 'adminApp.contact.spamToast',
    })
  }

  const filters: Array<{ id: FilterState; label: string }> = [
    { id: 'all', label: t('adminApp.contact.all') },
    { id: 'inbox', label: t('adminApp.contact.inbox') },
    { id: 'handled', label: t('adminApp.contact.handled') },
    { id: 'spam', label: t('adminApp.contact.spam') },
  ]

  return (
    <div className="space-y-5">
      <header>
        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t('adminApp.contact.title')}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t('adminApp.contact.subtitle')}</p>
      </header>

      <section className="space-y-3 rounded-card border border-line bg-card p-3 sm:p-4">
        <label className="relative block">
          <span className="sr-only">{t('adminApp.contact.searchPlaceholder')}</span>
          <Search aria-hidden="true" className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t('adminApp.contact.searchPlaceholder')}
            className={`${adminInputClass} ps-9`}
          />
        </label>
        <div role="tablist" aria-label={t('adminApp.contact.filters')} className="flex flex-wrap gap-2">
          {filters.map((item) => {
            const active = filter === item.id
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(item.id)}
                className={`min-h-11 rounded-button border px-3 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  active
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-line bg-background text-muted-foreground hover:text-foreground'
                }`}
              >
                {item.label}
              </button>
            )
          })}
        </div>
        {filter === 'spam' ? (
          <p className="text-xs text-muted-foreground">{t('adminApp.contact.spamHint')}</p>
        ) : null}
      </section>

      <AdminQueryState
        loading={query.isPending}
        error={query.isError}
        empty={filtered.length === 0}
        onRetry={() => void query.refetch()}
        emptyTitle={t('adminApp.contact.emptyTitle')}
        emptyHint={t('adminApp.contact.emptyHint')}
      >
        <ul className="space-y-2">
          {filtered.map((item) => {
            const handled = Boolean(item.handled_at)
            const isNew = !handled && !item.spam
            return (
              <li key={item.id} className="rounded-card border border-line bg-card p-3 sm:p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className="min-h-11 min-w-0 flex-1 text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="truncate font-semibold">{item.name}</span>
                      {isNew ? <AdminBadge tone="violet">{t('adminApp.contact.newBadge')}</AdminBadge> : null}
                      {item.spam ? <AdminBadge tone="danger">{t('adminApp.contact.spam')}</AdminBadge> : null}
                      {handled ? <AdminBadge tone="success">{t('adminApp.contact.handled')}</AdminBadge> : null}
                    </span>
                    <span dir="auto" className="mt-0.5 block break-all text-xs text-accent-text">{item.contact}</span>
                    <span dir="auto" className="mt-2 block text-sm font-medium">{item.subject}</span>
                  </button>
                  <time className="shrink-0 text-[11px] text-muted-foreground">{formatDate(item.created_at, locale)}</time>
                </div>
                <p dir="auto" className="mt-2 line-clamp-2 whitespace-pre-wrap break-words text-sm text-muted-foreground">
                  {item.message || t('adminApp.contact.noDetails')}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    className="min-h-11"
                    disabled={updateMutation.isPending}
                    onClick={() => toggleHandled(item)}
                  >
                    {handled ? <RotateCcw aria-hidden="true" className="size-3.5" /> : <Check aria-hidden="true" className="size-3.5" />}
                    {handled ? t('adminApp.contact.unmarkHandled') : t('adminApp.contact.markHandled')}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="min-h-11"
                    disabled={updateMutation.isPending}
                    onClick={() => toggleSpam(item)}
                  >
                    <ShieldAlert aria-hidden="true" className="size-3.5" />
                    {item.spam ? t('adminApp.contact.unmarkSpam') : t('adminApp.contact.markSpam')}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="min-h-11"
                    onClick={() => setSelectedId(item.id)}
                  >
                    <Mail aria-hidden="true" className="size-3.5" />
                    {t('adminApp.contact.openMessage')}
                  </Button>
                </div>
              </li>
            )
          })}
        </ul>
      </AdminQueryState>

      {selected ? (
        <AdminModal
          open
          onClose={() => setSelectedId(null)}
          title={selected.subject || t('adminApp.contact.title')}
          description={t('adminApp.contact.receivedAt', { time: formatDate(selected.created_at, locale) })}
          placement="end"
          footer={(
            <Button type="button" variant="secondary" className="min-h-11" onClick={() => setSelectedId(null)}>
              {t('adminApp.contact.close')}
            </Button>
          )}
        >
          <div className="space-y-4">
            <section className="rounded-card border border-line bg-background p-3 sm:p-4">
              <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <Inbox aria-hidden="true" className="size-3.5" />
                {t('adminApp.contact.contactLabel')}
              </h3>
              <p className="mt-2 font-medium">{selected.name}</p>
              <p dir="auto" className="mt-1 break-all text-sm text-accent-text">{selected.contact}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {!selected.handled_at && !selected.spam ? <AdminBadge tone="violet">{t('adminApp.contact.newBadge')}</AdminBadge> : null}
                {selected.spam ? <AdminBadge tone="danger">{t('adminApp.contact.spam')}</AdminBadge> : null}
                {selected.handled_at ? <AdminBadge tone="success">{t('adminApp.contact.handled')}</AdminBadge> : null}
              </div>
            </section>
            <section className="rounded-card border border-line bg-background p-3 sm:p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t('adminApp.contact.subject')}</h3>
              <p dir="auto" className="mt-2 text-sm font-medium">{selected.subject}</p>
              <p dir="auto" className="mt-3 whitespace-pre-wrap break-words text-sm text-muted-foreground">
                {selected.message || t('adminApp.contact.noDetails')}
              </p>
            </section>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                className="min-h-11"
                disabled={updateMutation.isPending}
                onClick={() => toggleHandled(selected)}
              >
                {selected.handled_at ? <RotateCcw aria-hidden="true" className="size-4" /> : <Check aria-hidden="true" className="size-4" />}
                {selected.handled_at ? t('adminApp.contact.unmarkHandled') : t('adminApp.contact.markHandled')}
              </Button>
              <Button
                type="button"
                variant="secondary"
                className="min-h-11"
                disabled={updateMutation.isPending}
                onClick={() => toggleSpam(selected)}
              >
                <ShieldAlert aria-hidden="true" className="size-4" />
                {selected.spam ? t('adminApp.contact.unmarkSpam') : t('adminApp.contact.markSpam')}
              </Button>
            </div>
          </div>
        </AdminModal>
      ) : null}
    </div>
  )
}
