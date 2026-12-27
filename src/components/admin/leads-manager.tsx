import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  CalendarDays,
  Download,
  ExternalLink,
  Filter,
  LayoutGrid,
  List,
  Mail,
  MessageCircle,
  Phone,
  Plus,
  Send,
} from 'lucide-react'
import { useEffect, useMemo, useState, type DragEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import {
  AdminBadge,
  AdminField,
  AdminModal,
  AdminQueryState,
  adminInputClass,
  adminTextareaClass,
} from '@/components/admin/admin-ui'
import { formatDate as formatWesternDate } from '@/lib/format'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/use-auth'
import {
  convertAdminRequestToProject,
  createAdminRequestNote,
  fetchAdminClients,
  fetchAdminLeads,
  fetchAdminRequestNotes,
  fetchAdminRequestQuotes,
  fetchAdminRequestStatusHistory,
  saveAdminRequestQuote,
  updateAdminLeadStatus,
} from '@/lib/supabase/admin'
import { supabase } from '@/lib/supabase/client'
import type {
  Json,
  ProfileRow,
  ProjectRequestRow,
  ProjectRequestStatus,
  RequestNoteRow,
  RequestStatusHistoryRow,
} from '@/lib/supabase/database.types'
import { cn } from '@/lib/utils'

const LEAD_STATUSES: ProjectRequestStatus[] = ['new', 'contacted', 'in_progress', 'closed']
const PAGE_SIZE = 10
const DAY = 24 * 60 * 60 * 1000
const CURRENCIES = ['USD', 'SAR', 'AED', 'EUR', 'GBP', 'EGP']

type SortKey = 'newest' | 'oldest' | 'name' | 'status'
type DatePreset = 'all' | '7' | '30' | '90' | 'custom'

function csvCell(value: unknown): string {
  const text = value === null || value === undefined ? '' : String(value)
  return `"${text.replace(/"/g, '""')}"`
}

function formatDate(value: string, locale: string, withTime = true): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return formatWesternDate(date, locale, withTime
    ? { dateStyle: 'medium', timeStyle: 'short' }
    : { dateStyle: 'medium' })
}

function isEmptyJson(value: Json | null | undefined): boolean {
  if (value === null || value === undefined || value === '') return true
  if (Array.isArray(value)) return value.length === 0
  if (typeof value === 'object') return Object.keys(value).length === 0
  return false
}

function humanizeKey(key: string): string {
  return key.replace(/[_-]+/g, ' ').replace(/\b\w/g, (char) => char.toUpperCase())
}

function JsonReadable({ value }: { value: Json }) {
  if (value === null || value === '') return <span className="text-muted-foreground">—</span>
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return <span dir="auto" className="break-words">{String(value)}</span>
  }
  if (Array.isArray(value)) {
    if (value.length === 0) return <span className="text-muted-foreground">—</span>
    return (
      <ul className="list-disc space-y-1 ps-5">
        {value.map((item, index) => (
          <li key={index} className="break-words"><JsonReadable value={item} /></li>
        ))}
      </ul>
    )
  }
  const entries = Object.entries(value).filter(([, item]) => !isEmptyJson(item))
  if (entries.length === 0) return <span className="text-muted-foreground">—</span>
  return (
    <dl className="space-y-1.5">
      {entries.map(([key, item]) => (
        <div key={key} className="grid gap-0.5 sm:grid-cols-[8rem_minmax(0,1fr)] sm:gap-3">
          <dt className="text-xs font-medium text-muted-foreground">{humanizeKey(key)}</dt>
          <dd className="min-w-0 text-sm"><JsonReadable value={item ?? null} /></dd>
        </div>
      ))}
    </dl>
  )
}

function BriefSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-card border border-line bg-background p-3 sm:p-4">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</h3>
      <div className="mt-2 text-sm">{children}</div>
    </section>
  )
}

interface LeadsManagerProps {
  focusId?: string
  onNavigate: (id: string, params?: Record<string, string>) => void
}

export function LeadsManager({ focusId, onNavigate }: LeadsManagerProps) {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const locale = i18n.resolvedLanguage === 'ar' ? 'ar' : 'en'

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | ProjectRequestStatus>('all')
  const [serviceFilter, setServiceFilter] = useState('all')
  const [datePreset, setDatePreset] = useState<DatePreset>('all')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [sort, setSort] = useState<SortKey>('newest')
  const [view, setView] = useState<'kanban' | 'table'>('kanban')
  const [page, setPage] = useState(1)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [bulkStatus, setBulkStatus] = useState<ProjectRequestStatus>('contacted')
  const [filterSheetOpen, setFilterSheetOpen] = useState(false)
  const [detailId, setDetailId] = useState<string | null>(focusId ?? null)
  const [dragOverStatus, setDragOverStatus] = useState<ProjectRequestStatus | null>(null)
  const [noteText, setNoteText] = useState('')
  const [quoteText, setQuoteText] = useState('')
  const [quoteAmount, setQuoteAmount] = useState('')
  const [quoteCurrency, setQuoteCurrency] = useState('USD')
  const [quoteMarkSent, setQuoteMarkSent] = useState(false)
  const [convertOpen, setConvertOpen] = useState(false)
  const [convertClientId, setConvertClientId] = useState('')
  const [convertTitle, setConvertTitle] = useState('')
  const [convertDescription, setConvertDescription] = useState('')
  const [downloadError, setDownloadError] = useState('')

  useEffect(() => {
    if (focusId) setDetailId(focusId)
  }, [focusId])

  const leadsQuery = useQuery({ queryKey: ['admin-leads'], queryFn: fetchAdminLeads })
  const notesQuery = useQuery({ queryKey: ['admin-request-notes'], queryFn: fetchAdminRequestNotes })
  const quotesQuery = useQuery({ queryKey: ['admin-request-quotes'], queryFn: fetchAdminRequestQuotes })
  const historyQuery = useQuery({ queryKey: ['admin-request-history'], queryFn: fetchAdminRequestStatusHistory })
  const clientsQuery = useQuery({ queryKey: ['admin-clients'], queryFn: fetchAdminClients })

  const leads = useMemo(() => leadsQuery.data ?? [], [leadsQuery.data])
  const detail = leads.find((item) => item.id === detailId) ?? null
  const detailQuote = quotesQuery.data?.find((item) => item.request_id === detailId) ?? null
  const detailNotes = (notesQuery.data ?? []).filter((item) => item.request_id === detailId)
  const detailHistory = (historyQuery.data ?? []).filter((item) => item.request_id === detailId)
  const detailClient = detail ? clientsQuery.data?.find((client) =>
    client.id === detail.user_id ||
    (Boolean(detail.email) && client.email?.toLowerCase() === detail.email?.toLowerCase()),
  ) : undefined

  useEffect(() => {
    if (!detail) return
    setQuoteText(detailQuote?.quote_text ?? '')
    setQuoteAmount(detailQuote?.amount !== null && detailQuote?.amount !== undefined ? String(detailQuote.amount) : '')
    setQuoteCurrency(detailQuote?.currency || 'USD')
    setQuoteMarkSent(Boolean(detailQuote?.sent_at))
    setConvertClientId(detail.user_id || detailClient?.id || '')
    setConvertTitle(t('adminApp.leads.defaultProjectTitle', {
      service: detail.service || t('adminApp.leads.unknownService'),
      name: detail.name,
    }))
    setConvertDescription(detail.idea?.slice(0, 3000) ?? '')
    setConvertOpen(false)
    setNoteText('')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detail?.id, detailQuote?.request_id, detailQuote?.updated_at])

  const serviceOptions = useMemo(
    () => Array.from(new Set(leads.map((item) => item.service?.trim()).filter((value): value is string => Boolean(value)))).sort(),
    [leads],
  )

  useEffect(() => {
    setPage(1)
  }, [search, statusFilter, serviceFilter, datePreset, fromDate, toDate, sort])

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    const now = leadsQuery.dataUpdatedAt
    let startMs: number | null = null
    let endMs: number | null = null
    if (datePreset === '7' || datePreset === '30' || datePreset === '90') {
      startMs = now - Number(datePreset) * DAY
    } else if (datePreset === 'custom') {
      if (fromDate) startMs = new Date(`${fromDate}T00:00:00`).getTime()
      if (toDate) endMs = new Date(`${toDate}T23:59:59.999`).getTime()
    }
    const statusOrder: Record<ProjectRequestStatus, number> = { new: 0, contacted: 1, in_progress: 2, closed: 3 }
    return leads
      .filter((lead) => {
        if (statusFilter !== 'all' && lead.status !== statusFilter) return false
        if (serviceFilter !== 'all' && (lead.service ?? '') !== serviceFilter) return false
        if (startMs !== null || endMs !== null) {
          const created = new Date(lead.created_at).getTime()
          if (startMs !== null && created < startMs) return false
          if (endMs !== null && created > endMs) return false
        }
        if (!term) return true
        return [lead.name, lead.email, lead.phone, lead.whatsapp, lead.telegram, lead.service, lead.idea]
          .some((value) => (value ?? '').toLowerCase().includes(term))
      })
      .sort((a, b) => {
        if (sort === 'oldest') return a.created_at.localeCompare(b.created_at)
        if (sort === 'name') return a.name.localeCompare(b.name, locale)
        if (sort === 'status') return statusOrder[a.status] - statusOrder[b.status] || b.created_at.localeCompare(a.created_at)
        return b.created_at.localeCompare(a.created_at)
      })
  }, [datePreset, fromDate, leads, leadsQuery.dataUpdatedAt, locale, search, serviceFilter, sort, statusFilter, toDate])

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, pages)
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)

  const hasActiveFilters = Boolean(search.trim()) || statusFilter !== 'all' || serviceFilter !== 'all' || datePreset !== 'all'

  function clearFilters() {
    setSearch('')
    setStatusFilter('all')
    setServiceFilter('all')
    setDatePreset('all')
    setFromDate('')
    setToDate('')
    setSort('newest')
  }

  function updateLeadCache(
    updater: (lead: ProjectRequestRow) => ProjectRequestRow,
    ids: Set<string>,
  ) {
    const key = ['admin-leads'] as const
    const previous = queryClient.getQueryData<ProjectRequestRow[]>(key)
    queryClient.setQueryData<ProjectRequestRow[]>(key, (old) =>
      (old ?? []).map((lead) => (ids.has(lead.id) ? updater(lead) : lead)),
    )
    return previous
  }

  const statusMutation = useMutation({
    mutationFn: (values: { id: string; status: ProjectRequestStatus }) =>
      updateAdminLeadStatus(values.id, values.status),
    onMutate: async (values) => {
      await queryClient.cancelQueries({ queryKey: ['admin-leads'] })
      const previous = updateLeadCache((lead) => ({ ...lead, status: values.status }), new Set([values.id]))
      return { previous }
    },
    onError: (_error, _values, context) => {
      if (context?.previous) queryClient.setQueryData(['admin-leads'], context.previous)
      toast.error(t('adminApp.leads.statusChangeFailed'))
    },
    onSuccess: () => toast.success(t('adminApp.leads.statusChanged')),
    onSettled: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-leads'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-request-history'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-nav-counts'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-overview', user?.id] }),
      ])
    },
  })

  const bulkMutation = useMutation({
    mutationFn: async (values: { ids: string[]; status: ProjectRequestStatus }) => {
      const results = await Promise.allSettled(
        values.ids.map((id) => updateAdminLeadStatus(id, values.status)),
      )
      const failed = results.filter((result) => result.status === 'rejected').length
      if (failed > 0 && failed === results.length) throw new Error('bulk_failed')
      return { updated: values.ids.length - failed, failed }
    },
    onMutate: async (values) => {
      await queryClient.cancelQueries({ queryKey: ['admin-leads'] })
      const previous = updateLeadCache((lead) => ({ ...lead, status: values.status }), new Set(values.ids))
      return { previous }
    },
    onError: (_error, _values, context) => {
      if (context?.previous) queryClient.setQueryData(['admin-leads'], context.previous)
      toast.error(t('adminApp.leads.bulkFailed'))
    },
    onSuccess: (result) => {
      if (result.failed > 0) {
        toast.error(t('adminApp.leads.bulkFailed'))
      } else {
        toast.success(t('adminApp.leads.bulkUpdated', { count: result.updated }))
      }
      setSelectedIds(new Set())
    },
    onSettled: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-leads'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-request-history'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-nav-counts'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-overview', user?.id] }),
      ])
    },
  })

  const noteMutation = useMutation({
    mutationFn: (values: { requestId: string; body: string }) => {
      if (!user) throw new Error('auth_required')
      return createAdminRequestNote(values.requestId, user.id, values.body)
    },
    onSuccess: async () => {
      setNoteText('')
      toast.success(t('adminApp.leads.noteAdded'))
      await queryClient.invalidateQueries({ queryKey: ['admin-request-notes'] })
    },
    onError: () => toast.error(t('adminApp.scanError')),
  })

  const quoteMutation = useMutation({
    mutationFn: (values: {
      requestId: string
      quoteText: string
      amount: number | null
      currency: string
      sentAt: string | null
    }) => {
      if (!user) throw new Error('auth_required')
      return saveAdminRequestQuote({ ...values, updatedBy: user.id })
    },
    onSuccess: async () => {
      toast.success(t('adminApp.leads.quoteSaved'))
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-request-quotes'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-leads'] }),
      ])
    },
    onError: () => toast.error(t('adminApp.scanError')),
  })

  const convertMutation = useMutation({
    mutationFn: (values: { requestId: string; clientId: string; title: string; description: string }) => {
      if (!user) throw new Error('auth_required')
      return convertAdminRequestToProject({ ...values, actorId: user.id })
    },
    onSuccess: async (projectId) => {
      toast.success(t('adminApp.leads.convertSuccess'))
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-leads'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-projects'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-request-history'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-nav-counts'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-overview', user?.id] }),
      ])
      setDetailId(null)
      onNavigate('projects', { focus: projectId })
    },
    onError: () => toast.error(t('adminApp.leads.convertFailed')),
  })

  function toggleSelect(id: string) {
    setSelectedIds((previous) => {
      const next = new Set(previous)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function toggleSelectPage() {
    setSelectedIds((previous) => {
      const next = new Set(previous)
      const allSelected = pageItems.every((item) => next.has(item.id))
      for (const item of pageItems) {
        if (allSelected) next.delete(item.id)
        else next.add(item.id)
      }
      return next
    })
  }

  function exportCsv() {
    const header = [
      'id', 'name', 'email', 'phone', 'whatsapp', 'telegram', 'service', 'budget',
      'status', 'features', 'idea', 'created_at', 'terms_version', 'consent_at',
    ]
    const rows = filtered.map((lead) => [
      lead.id, lead.name, lead.email ?? '', lead.phone ?? '', lead.whatsapp ?? '', lead.telegram ?? '',
      lead.service ?? '', lead.budget ?? '', lead.status, (lead.features ?? []).join('; '),
      lead.idea ?? '', lead.created_at, lead.terms_version ?? '', lead.consent_at ?? '',
    ].map(csvCell).join(','))
    const csv = `\uFEFF${header.join(',')}\n${rows.join('\n')}`
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `arcorbit-requests-${new Date().toISOString().slice(0, 10)}.csv`
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    URL.revokeObjectURL(url)
  }

  function handleDrop(event: DragEvent<HTMLElement>, status: ProjectRequestStatus) {
    event.preventDefault()
    setDragOverStatus(null)
    const id = event.dataTransfer.getData('text/plain')
    if (!id) return
    const lead = leads.find((item) => item.id === id)
    if (!lead || lead.status === status) return
    statusMutation.mutate({ id, status })
  }

  function saveQuote() {
    if (!detail) return
    let amount: number | null = null
    if (quoteAmount.trim()) {
      const parsed = Number(quoteAmount)
      if (!Number.isFinite(parsed) || parsed < 0) {
        toast.error(t('adminApp.leads.invalidQuote'))
        return
      }
      amount = parsed
    }
    const sentAt = quoteMarkSent ? (detailQuote?.sent_at ?? new Date().toISOString()) : null
    quoteMutation.mutate({
      requestId: detail.id,
      quoteText,
      amount,
      currency: quoteCurrency,
      sentAt,
    })
  }

  function submitConvert() {
    if (!detail) return
    if (!convertClientId) {
      toast.error(t('adminApp.leads.selectClientFirst'))
      return
    }
    if (!convertTitle.trim()) return
    convertMutation.mutate({
      requestId: detail.id,
      clientId: convertClientId,
      title: convertTitle.trim(),
      description: convertDescription.trim(),
    })
  }

  function whatsappHref(lead: ProjectRequestRow): string | null {
    const raw = lead.whatsapp?.trim() || lead.phone?.trim() || ''
    const digits = raw.replace(/[^\d]/g, '')
    return digits ? `https://wa.me/${digits}` : null
  }

  function telegramHref(lead: ProjectRequestRow): string | null {
    const raw = lead.telegram?.trim() ?? ''
    if (!raw) return null
    if (/^https:\/\/t\.me\//i.test(raw)) return raw
    if (/^https:\/\//i.test(raw)) return raw
    return `https://t.me/${raw.replace(/^@/, '')}`
  }

  async function openAttachment(path: string) {
    setDownloadError('')
    const { data, error } = await supabase.storage.from('project-files').createSignedUrl(path, 60)
    if (error) {
      setDownloadError(t('adminApp.scanError'))
      return
    }
    window.open(data.signedUrl, '_blank', 'noopener,noreferrer')
  }

  function renderFilters(prefix: string) {
    return (
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <AdminField label={t('adminApp.leads.statusFilter')}>
          <select
            id={`${prefix}-status`}
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as 'all' | ProjectRequestStatus)}
            className={adminInputClass}
          >
            <option value="all">{t('adminApp.all')}</option>
            {LEAD_STATUSES.map((status) => (
              <option key={status} value={status}>{t(`adminApp.leadStatuses.${status}`)}</option>
            ))}
          </select>
        </AdminField>
        <AdminField label={t('adminApp.leads.serviceFilter')}>
          <select
            id={`${prefix}-service`}
            value={serviceFilter}
            onChange={(event) => setServiceFilter(event.target.value)}
            className={adminInputClass}
          >
            <option value="all">{t('adminApp.all')}</option>
            {serviceOptions.map((service) => (
              <option key={service} value={service}>{service}</option>
            ))}
          </select>
        </AdminField>
        <AdminField label={t('adminApp.leads.dateRange')}>
          <select
            id={`${prefix}-date`}
            value={datePreset}
            onChange={(event) => setDatePreset(event.target.value as DatePreset)}
            className={adminInputClass}
          >
            <option value="all">{t('adminApp.leads.allDates')}</option>
            <option value="7">{t('adminApp.leads.last7')}</option>
            <option value="30">{t('adminApp.leads.last30')}</option>
            <option value="90">{t('adminApp.leads.last90')}</option>
            <option value="custom">{t('adminApp.leads.fromDate')} / {t('adminApp.leads.toDate')}</option>
          </select>
        </AdminField>
        {datePreset === 'custom' ? (
          <>
            <AdminField label={t('adminApp.leads.fromDate')}>
              <input
                id={`${prefix}-from`}
                type="date"
                value={fromDate}
                onChange={(event) => setFromDate(event.target.value)}
                className={adminInputClass}
              />
            </AdminField>
            <AdminField label={t('adminApp.leads.toDate')}>
              <input
                id={`${prefix}-to`}
                type="date"
                value={toDate}
                onChange={(event) => setToDate(event.target.value)}
                className={adminInputClass}
              />
            </AdminField>
          </>
        ) : null}
        <AdminField label={t('adminApp.leads.received')}>
          <select
            id={`${prefix}-sort`}
            value={sort}
            onChange={(event) => setSort(event.target.value as SortKey)}
            className={adminInputClass}
          >
            <option value="newest">{t('adminApp.leads.sortNewest')}</option>
            <option value="oldest">{t('adminApp.leads.sortOldest')}</option>
            <option value="name">{t('adminApp.leads.sortName')}</option>
            <option value="status">{t('adminApp.leads.sortStatus')}</option>
          </select>
        </AdminField>
      </div>
    )
  }

  const selectedCount = selectedIds.size

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t('adminApp.leads.title')}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{t('adminApp.leads.subtitle')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="secondary" className="min-h-11" onClick={exportCsv} disabled={filtered.length === 0}>
            <Download aria-hidden="true" className="size-4" />
            {t('adminApp.leads.exportCsv')}
          </Button>
        </div>
      </header>

      <section className="rounded-card border border-line bg-card p-4">
        <div className="flex flex-wrap items-center gap-2">
          <label className="min-w-0 flex-1">
            <span className="sr-only">{t('adminApp.leads.searchPlaceholder')}</span>
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t('adminApp.leads.searchPlaceholder')}
              className="block min-h-11 w-full rounded-button border border-line bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </label>
          <Button
            type="button"
            variant="secondary"
            className="min-h-11 md:hidden"
            onClick={() => setFilterSheetOpen(true)}
          >
            <Filter aria-hidden="true" className="size-4" />
            {t('adminApp.leads.filters')}
            {hasActiveFilters ? <span className="size-1.5 rounded-full bg-accent" aria-hidden="true" /> : null}
          </Button>
          <div className="hidden items-center gap-1 rounded-button border border-line bg-background p-1 lg:inline-flex" role="group" aria-label={t('adminApp.leads.title')}>
            <button
              type="button"
              onClick={() => setView('kanban')}
              aria-pressed={view === 'kanban'}
              className={cn(
                'inline-flex min-h-9 items-center gap-1.5 rounded-button px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                view === 'kanban' ? 'bg-card-strong text-foreground' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <LayoutGrid aria-hidden="true" className="size-4" />
              {t('adminApp.leads.viewKanban')}
            </button>
            <button
              type="button"
              onClick={() => setView('table')}
              aria-pressed={view === 'table'}
              className={cn(
                'inline-flex min-h-9 items-center gap-1.5 rounded-button px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                view === 'table' ? 'bg-card-strong text-foreground' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <List aria-hidden="true" className="size-4" />
              {t('adminApp.leads.viewTable')}
            </button>
          </div>
        </div>
        <div className="mt-4 hidden md:block">{renderFilters('desktop')}</div>
        {hasActiveFilters ? (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button type="button" size="sm" variant="ghost" className="min-h-10" onClick={clearFilters}>
              {t('adminApp.leads.clearFilters')}
            </Button>
          </div>
        ) : null}
      </section>

      {selectedCount > 0 ? (
        <div className="sticky bottom-20 z-20 rounded-card border border-primary/40 bg-card p-3 shadow-lg lg:bottom-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium">{t('adminApp.leads.selectedCount', { count: selectedCount })}</span>
            <label className="flex min-w-0 items-center gap-2 text-sm">
              <span className="sr-only">{t('adminApp.leads.bulkStatus')}</span>
              <select
                value={bulkStatus}
                onChange={(event) => setBulkStatus(event.target.value as ProjectRequestStatus)}
                className="min-h-11 rounded-button border border-line bg-background px-3 text-sm"
              >
                {LEAD_STATUSES.map((status) => (
                  <option key={status} value={status}>{t(`adminApp.leadStatuses.${status}`)}</option>
                ))}
              </select>
            </label>
            <Button
              type="button"
              size="sm"
              className="min-h-11"
              disabled={bulkMutation.isPending}
              onClick={() => bulkMutation.mutate({ ids: Array.from(selectedIds), status: bulkStatus })}
            >
              {t('adminApp.leads.applyStatus')}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="min-h-11"
              onClick={() => setSelectedIds(new Set())}
            >
              {t('adminApp.leads.clearSelection')}
            </Button>
          </div>
        </div>
      ) : null}

      <AdminQueryState
        loading={leadsQuery.isPending}
        error={leadsQuery.isError}
        empty={filtered.length === 0}
        onRetry={() => void leadsQuery.refetch()}
        emptyTitle={leads.length === 0 ? t('adminApp.leads.emptyNoneTitle') : t('adminApp.leads.emptyTitle')}
        emptyHint={leads.length === 0 ? t('adminApp.leads.emptyNoneHint') : t('adminApp.leads.emptyHint')}
        emptyAction={hasActiveFilters ? (
          <Button type="button" variant="secondary" className="min-h-11" onClick={clearFilters}>
            {t('adminApp.leads.clearFilters')}
          </Button>
        ) : undefined}
      >
        <>
          <div className="space-y-2 lg:hidden">
            <div className="flex items-center justify-between gap-2">
              <label className="flex min-h-11 items-center gap-2 text-sm text-muted-foreground">
                <input
                  type="checkbox"
                  checked={pageItems.length > 0 && pageItems.every((item) => selectedIds.has(item.id))}
                  onChange={toggleSelectPage}
                  className="size-5 accent-[var(--color-gate-violet)]"
                />
                {t('adminApp.leads.selectAll')}
              </label>
            </div>
            {pageItems.map((lead) => (
              <article key={lead.id} className="rounded-card border border-line bg-card p-3">
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    aria-label={t('adminApp.leads.selectRow', { name: lead.name })}
                    checked={selectedIds.has(lead.id)}
                    onChange={() => toggleSelect(lead.id)}
                    className="mt-1 size-5 shrink-0 accent-[var(--color-gate-violet)]"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{lead.name}</p>
                        <p className="text-xs text-muted-foreground">{lead.service || t('adminApp.leads.unknownService')}</p>
                      </div>
                      <AdminBadge tone={lead.status === 'new' ? 'violet' : lead.status === 'in_progress' ? 'cyan' : 'neutral'}>
                        {t(`adminApp.leadStatuses.${lead.status}`)}
                      </AdminBadge>
                    </div>
                    <p className="mt-1 truncate text-xs text-muted-foreground" dir="ltr">{lead.email || lead.phone || '—'}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{formatDate(lead.created_at, locale, false)}</p>
                    <div className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
                      <label className="block">
                        <span className="sr-only">{t('adminApp.leads.statusFilter')}</span>
                        <select
                          value={lead.status}
                          onChange={(event) => statusMutation.mutate({
                            id: lead.id,
                            status: event.target.value as ProjectRequestStatus,
                          })}
                          className="min-h-11 w-full rounded-button border border-line bg-background px-3 text-sm"
                        >
                          {LEAD_STATUSES.map((status) => (
                            <option key={status} value={status}>{t(`adminApp.leadStatuses.${status}`)}</option>
                          ))}
                        </select>
                      </label>
                      <Button type="button" size="sm" variant="secondary" className="min-h-11" onClick={() => setDetailId(lead.id)}>
                        {t('adminApp.leads.openDetails')}
                      </Button>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>

          <div className="hidden lg:block">
            {view === 'kanban' ? (
              <div>
                <p className="mb-3 text-xs text-muted-foreground">{t('adminApp.leads.dragHint')}</p>
                <div className="grid gap-4 xl:grid-cols-4">
                  {LEAD_STATUSES.map((status) => {
                    const columnLeads = pageItems.filter((lead) => lead.status === status)
                    return (
                      <section
                        key={status}
                        aria-label={t(`adminApp.leadStatuses.${status}`)}
                        onDragOver={(event) => {
                          event.preventDefault()
                          setDragOverStatus(status)
                        }}
                        onDragLeave={() => setDragOverStatus((current) => (current === status ? null : current))}
                        onDrop={(event) => handleDrop(event, status)}
                        className={cn(
                          'flex min-h-40 flex-col rounded-card border bg-card p-3 transition-colors',
                          dragOverStatus === status ? 'border-primary bg-card-strong' : 'border-line',
                        )}
                      >
                        <div className="flex items-center justify-between gap-2 px-1">
                          <h3 className="text-sm font-semibold">{t(`adminApp.leadStatuses.${status}`)}</h3>
                          <span className="inline-flex min-w-6 justify-center rounded-full border border-line bg-background px-1.5 py-0.5 text-xs tabular-nums text-muted-foreground">
                            {columnLeads.length}
                          </span>
                        </div>
                        {columnLeads.length === 0 ? (
                          <p className="mt-4 rounded-button border border-dashed border-line px-3 py-6 text-center text-xs text-muted-foreground">
                            {t('adminApp.none')}
                          </p>
                        ) : (
                          <ul className="mt-3 space-y-2">
                            {columnLeads.map((lead) => (
                              <li key={lead.id}>
                                <article
                                  draggable
                                  onDragStart={(event) => {
                                    event.dataTransfer.setData('text/plain', lead.id)
                                    event.dataTransfer.effectAllowed = 'move'
                                  }}
                                  className="cursor-grab rounded-button border border-line bg-background p-3 active:cursor-grabbing"
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <p className="min-w-0 truncate text-sm font-semibold">{lead.name}</p>
                                    {lead.converted_project_id ? <AdminBadge tone="success">{t('adminApp.projects.details')}</AdminBadge> : null}
                                  </div>
                                  <p className="mt-0.5 truncate text-xs text-muted-foreground">
                                    {lead.service || t('adminApp.leads.unknownService')}
                                  </p>
                                  <p className="mt-1 text-[11px] text-muted-foreground">{formatDate(lead.created_at, locale, false)}</p>
                                  <button
                                    type="button"
                                    onClick={() => setDetailId(lead.id)}
                                    className="mt-2 min-h-9 rounded-button text-xs font-semibold text-accent-text hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                  >
                                    {t('adminApp.leads.openDetails')}
                                  </button>
                                </article>
                              </li>
                            ))}
                          </ul>
                        )}
                      </section>
                    )
                  })}
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-card border border-line bg-card">
                <table className="w-full min-w-[50rem] text-sm">
                  <thead>
                    <tr className="border-b border-line bg-background/40 text-xs text-muted-foreground">
                      <th scope="col" className="w-12 px-3 py-2.5 text-start font-medium">
                        <input
                          type="checkbox"
                          aria-label={t('adminApp.leads.selectAll')}
                          checked={pageItems.length > 0 && pageItems.every((item) => selectedIds.has(item.id))}
                          onChange={toggleSelectPage}
                          className="size-4 accent-[var(--color-gate-violet)]"
                        />
                      </th>
                      <th scope="col" className="py-2.5 pe-3 text-start font-medium">{t('adminApp.leads.name')}</th>
                      <th scope="col" className="py-2.5 pe-3 text-start font-medium">{t('adminApp.leads.service')}</th>
                      <th scope="col" className="py-2.5 pe-3 text-start font-medium">{t('adminApp.leads.status')}</th>
                      <th scope="col" className="py-2.5 pe-3 text-start font-medium">{t('adminApp.leads.received')}</th>
                      <th scope="col" className="py-2.5 pe-3 text-end font-medium">{t('adminApp.actions')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageItems.map((lead) => (
                      <tr key={lead.id} className="border-b border-line last:border-0 hover:bg-card-strong/50">
                        <td className="px-3 py-2.5">
                          <input
                            type="checkbox"
                            aria-label={t('adminApp.leads.selectRow', { name: lead.name })}
                            checked={selectedIds.has(lead.id)}
                            onChange={() => toggleSelect(lead.id)}
                            className="size-4 accent-[var(--color-gate-violet)]"
                          />
                        </td>
                        <td className="py-2.5 pe-3">
                          <p className="font-medium">{lead.name}</p>
                          <p dir="ltr" className="text-xs text-muted-foreground">{lead.email || lead.phone || '—'}</p>
                        </td>
                        <td className="py-2.5 pe-3">{lead.service || t('adminApp.leads.unknownService')}</td>
                        <td className="py-2.5 pe-3">
                          <label>
                            <span className="sr-only">{t('adminApp.leads.statusFilter')}</span>
                            <select
                              value={lead.status}
                              onChange={(event) => statusMutation.mutate({
                                id: lead.id,
                                status: event.target.value as ProjectRequestStatus,
                              })}
                              className="min-h-10 rounded-button border border-line bg-background px-2 text-sm"
                            >
                              {LEAD_STATUSES.map((status) => (
                                <option key={status} value={status}>{t(`adminApp.leadStatuses.${status}`)}</option>
                              ))}
                            </select>
                          </label>
                        </td>
                        <td className="whitespace-nowrap py-2.5 pe-3 text-xs text-muted-foreground">
                          {formatDate(lead.created_at, locale, false)}
                        </td>
                        <td className="py-2.5 pe-3 text-end">
                          <Button type="button" size="sm" variant="secondary" className="min-h-10" onClick={() => setDetailId(lead.id)}>
                            {t('adminApp.leads.openDetails')}
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground">
              {t('adminApp.leads.pageInfo', { page: safePage, pages, total: filtered.length })}
            </p>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                className="min-h-11"
                disabled={safePage <= 1}
                onClick={() => setPage((value) => Math.max(1, value - 1))}
              >
                {t('adminApp.leads.prev')}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                className="min-h-11"
                disabled={safePage >= pages}
                onClick={() => setPage((value) => Math.min(pages, value + 1))}
              >
                {t('adminApp.leads.next')}
              </Button>
            </div>
          </div>
        </>
      </AdminQueryState>

      <AdminModal
        open={filterSheetOpen}
        onClose={() => setFilterSheetOpen(false)}
        title={t('adminApp.leads.filters')}
        placement="bottom"
        size="lg"
        footer={(
          <>
            <Button type="button" variant="secondary" className="min-h-11" onClick={clearFilters}>
              {t('adminApp.leads.clearFilters')}
            </Button>
            <Button type="button" className="min-h-11" onClick={() => setFilterSheetOpen(false)}>
              {t('adminApp.close')}
            </Button>
          </>
        )}
      >
        {renderFilters('sheet')}
      </AdminModal>

      {detail ? (
        <AdminModal
          open={Boolean(detail)}
          onClose={() => setDetailId(null)}
          title={detail.name}
          description={`${detail.service || t('adminApp.leads.unknownService')} · ${formatDate(detail.created_at, locale)}`}
          placement="end"
          footer={(
            <Button type="button" variant="secondary" className="min-h-11" onClick={() => setDetailId(null)}>
              {t('adminApp.close')}
            </Button>
          )}
        >
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <AdminBadge tone={detail.status === 'new' ? 'violet' : detail.status === 'in_progress' ? 'cyan' : detail.status === 'closed' ? 'success' : 'neutral'}>
                {t(`adminApp.leadStatuses.${detail.status}`)}
              </AdminBadge>
              <label className="flex items-center gap-2 text-sm">
                <span className="text-muted-foreground">{t('adminApp.status')}</span>
                <select
                  value={detail.status}
                  onChange={(event) => statusMutation.mutate({
                    id: detail.id,
                    status: event.target.value as ProjectRequestStatus,
                  })}
                  className="min-h-11 rounded-button border border-line bg-background px-3 text-sm"
                >
                  {LEAD_STATUSES.map((status) => (
                    <option key={status} value={status}>{t(`adminApp.leadStatuses.${status}`)}</option>
                  ))}
                </select>
              </label>
            </div>

            <BriefSection title={t('adminApp.leads.contactSection')}>
              <div className="grid gap-1.5 text-sm">
                <p><span className="text-muted-foreground">{t('adminApp.leads.name')}: </span>{detail.name}</p>
                {detail.email ? <p dir="ltr"><span className="text-muted-foreground">{t('adminApp.leads.email')}: </span>{detail.email}</p> : null}
                {detail.phone ? <p dir="ltr"><span className="text-muted-foreground">{t('adminApp.leads.phone')}: </span>{detail.phone}</p> : null}
                {detail.whatsapp ? <p dir="ltr"><span className="text-muted-foreground">{t('adminApp.leads.whatsapp')}: </span>{detail.whatsapp}</p> : null}
                {detail.telegram ? <p dir="ltr"><span className="text-muted-foreground">{t('adminApp.leads.telegram')}: </span>{detail.telegram}</p> : null}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {whatsappHref(detail) ? (
                  <Button asChild size="sm" variant="secondary" className="min-h-11">
                    <a href={whatsappHref(detail)!} target="_blank" rel="noreferrer">
                      <MessageCircle aria-hidden="true" className="size-4" />
                      {t('adminApp.leads.whatsapp')}
                    </a>
                  </Button>
                ) : null}
                {detail.email ? (
                  <Button asChild size="sm" variant="secondary" className="min-h-11">
                    <a href={`mailto:${detail.email}`}>
                      <Mail aria-hidden="true" className="size-4" />
                      {t('adminApp.leads.email')}
                    </a>
                  </Button>
                ) : null}
                {telegramHref(detail) ? (
                  <Button asChild size="sm" variant="secondary" className="min-h-11">
                    <a href={telegramHref(detail)!} target="_blank" rel="noreferrer">
                      <Send aria-hidden="true" className="size-4" />
                      {t('adminApp.leads.telegram')}
                    </a>
                  </Button>
                ) : null}
                {detail.phone ? (
                  <Button asChild size="sm" variant="secondary" className="min-h-11">
                    <a href={`tel:${detail.phone}`}>
                      <Phone aria-hidden="true" className="size-4" />
                      {t('adminApp.leads.phone')}
                    </a>
                  </Button>
                ) : null}
                {!detail.email && !detail.phone && !detail.whatsapp && !detail.telegram ? (
                  <p className="text-sm text-muted-foreground">{t('adminApp.leads.noContact')}</p>
                ) : null}
              </div>
            </BriefSection>

            <BriefSection title={t('adminApp.leads.briefType')}>
              <p>{detail.service || t('adminApp.leads.unknownService')}</p>
              {detail.budget ? <p className="mt-1 text-muted-foreground">{t('adminApp.leads.budget')}: {detail.budget}</p> : null}
              {detail.features?.length ? (
                <p className="mt-1 text-muted-foreground">{t('adminApp.leads.features')}: {detail.features.join(' · ')}</p>
              ) : null}
            </BriefSection>

            <BriefSection title={t('adminApp.leads.idea')}>
              <p dir="auto" className="whitespace-pre-wrap break-words">{detail.idea || '—'}</p>
              {detail.message ? <p dir="auto" className="mt-2 whitespace-pre-wrap break-words text-muted-foreground">{detail.message}</p> : null}
            </BriefSection>

            {!isEmptyJson(detail.scope) ? (
              <BriefSection title={t('adminApp.leads.briefScope')}>
                <JsonReadable value={detail.scope} />
              </BriefSection>
            ) : null}
            {!isEmptyJson(detail.tech_choice) ? (
              <BriefSection title={t('adminApp.leads.briefTech')}>
                <JsonReadable value={detail.tech_choice} />
              </BriefSection>
            ) : null}
            {!isEmptyJson(detail.timeline) ? (
              <BriefSection title={t('adminApp.leads.briefTimeline')}>
                <JsonReadable value={detail.timeline} />
              </BriefSection>
            ) : null}
            {!isEmptyJson(detail.details) ? (
              <BriefSection title={t('adminApp.leads.briefDetails')}>
                <JsonReadable value={detail.details} />
              </BriefSection>
            ) : null}

            <BriefSection title={t('adminApp.leads.consent')}>
              <dl className="grid gap-1.5 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-muted-foreground">{t('adminApp.leads.consentAt')}</dt>
                  <dd>{detail.consent_at ? formatDate(detail.consent_at, locale) : t('adminApp.leads.notRecorded')}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">{t('adminApp.leads.termsVersion')}</dt>
                  <dd>{detail.terms_version || t('adminApp.leads.notRecorded')}</dd>
                </div>
              </dl>
              {detail.attachment_path ? (
                <button
                  type="button"
                  onClick={() => void openAttachment(detail.attachment_path!)}
                  className="mt-2 inline-flex min-h-11 items-center gap-2 rounded-button text-sm font-semibold text-accent-text hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <ExternalLink aria-hidden="true" className="size-4" />
                  {t('adminApp.leads.openDetails')}
                </button>
              ) : null}
              {downloadError ? <p role="alert" className="mt-1 text-xs text-danger">{downloadError}</p> : null}
            </BriefSection>

            <section className="rounded-card border border-line bg-background p-3 sm:p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t('adminApp.leads.privateQuote')}</h3>
              <p className="mt-1 text-xs text-muted-foreground">{t('adminApp.leads.quoteHint')}</p>
              <div className="mt-3 space-y-3">
                <AdminField label={t('adminApp.leads.quoteText')}>
                  <textarea
                    rows={3}
                    value={quoteText}
                    maxLength={4000}
                    onChange={(event) => setQuoteText(event.target.value)}
                    className={adminTextareaClass}
                  />
                </AdminField>
                <div className="grid gap-3 sm:grid-cols-2">
                  <AdminField label={t('adminApp.leads.amount')}>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      inputMode="decimal"
                      value={quoteAmount}
                      onChange={(event) => setQuoteAmount(event.target.value)}
                      className={adminInputClass}
                    />
                  </AdminField>
                  <AdminField label={t('adminApp.leads.currency')}>
                    <select
                      value={quoteCurrency}
                      onChange={(event) => setQuoteCurrency(event.target.value)}
                      className={adminInputClass}
                    >
                      {CURRENCIES.map((currency) => <option key={currency} value={currency}>{currency}</option>)}
                    </select>
                  </AdminField>
                </div>
                <label className="flex min-h-11 items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={quoteMarkSent}
                    onChange={(event) => setQuoteMarkSent(event.target.checked)}
                    className="size-5 accent-[var(--color-gate-violet)]"
                  />
                  {t('adminApp.leads.markSent')}
                </label>
                {detailQuote?.sent_at ? (
                  <p className="text-xs text-muted-foreground">
                    {t('adminApp.leads.quoteSavedAt', { time: formatDate(detailQuote.sent_at, locale) })}
                  </p>
                ) : null}
                <Button type="button" size="sm" className="min-h-11" disabled={quoteMutation.isPending} onClick={saveQuote}>
                  {quoteMutation.isPending ? t('adminApp.saving') : t('adminApp.leads.saveQuote')}
                </Button>
              </div>
            </section>

            <section className="rounded-card border border-line bg-background p-3 sm:p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t('adminApp.leads.notes')}</h3>
              {detailNotes.length === 0 ? (
                <p className="mt-2 text-sm text-muted-foreground">{t('adminApp.leads.notesEmpty')}</p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {detailNotes.map((note: RequestNoteRow) => (
                    <li key={note.id} className="rounded-button border border-line bg-card p-3">
                      <p dir="auto" className="whitespace-pre-wrap break-words text-sm">{note.body}</p>
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        {t('adminApp.leads.noteAuthor')} · {formatDate(note.created_at, locale)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-3 space-y-2">
                <AdminField label={t('adminApp.leads.addNote')}>
                  <textarea
                    rows={3}
                    value={noteText}
                    maxLength={3000}
                    onChange={(event) => setNoteText(event.target.value)}
                    placeholder={t('adminApp.leads.notePlaceholder')}
                    className={adminTextareaClass}
                  />
                </AdminField>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  className="min-h-11"
                  disabled={!noteText.trim() || noteMutation.isPending}
                  onClick={() => noteMutation.mutate({ requestId: detail.id, body: noteText.trim() })}
                >
                  {t('adminApp.leads.addNote')}
                </Button>
              </div>
            </section>

            <section className="rounded-card border border-line bg-background p-3 sm:p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t('adminApp.leads.statusHistory')}</h3>
              {detailHistory.length === 0 ? (
                <p className="mt-2 text-sm text-muted-foreground">{t('adminApp.leads.historyEmpty')}</p>
              ) : (
                <ol className="mt-2 space-y-2">
                  {detailHistory.map((entry: RequestStatusHistoryRow) => (
                    <li key={entry.id} className="flex items-start gap-2 text-sm">
                      <CalendarDays aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                      <div>
                        <p>
                          {entry.from_status
                            ? t('adminApp.leads.statusChangedFrom', {
                                from: t(`adminApp.leadStatuses.${entry.from_status as ProjectRequestStatus}`),
                                to: t(`adminApp.leadStatuses.${entry.to_status as ProjectRequestStatus}`),
                              })
                            : t(`adminApp.leadStatuses.${entry.to_status as ProjectRequestStatus}`)}
                        </p>
                        <p className="text-xs text-muted-foreground">{formatDate(entry.created_at, locale)}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </section>

            <section className="rounded-card border border-line bg-background p-3 sm:p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t('adminApp.leads.convertTitle')}</h3>
              {detail.converted_project_id ? (
                <div className="mt-3">
                  <Button
                    type="button"
                    size="sm"
                    className="min-h-11"
                    onClick={() => onNavigate('projects', { focus: detail.converted_project_id! })}
                  >
                    {t('adminApp.leads.convertedLink')}
                  </Button>
                </div>
              ) : !convertOpen ? (
                <div className="mt-3">
                  <Button type="button" size="sm" variant="secondary" className="min-h-11" onClick={() => setConvertOpen(true)}>
                    {t('adminApp.leads.convertTitle')}
                  </Button>
                </div>
              ) : (clientsQuery.data ?? []).length === 0 ? (
                <p className="mt-2 text-sm text-muted-foreground">{t('adminApp.leads.noClients')}</p>
              ) : (
                <div className="mt-3 space-y-3">
                  <AdminField label={t('adminApp.leads.convertClient')}>
                    <select
                      value={convertClientId}
                      onChange={(event) => setConvertClientId(event.target.value)}
                      className={adminInputClass}
                    >
                      <option value="">{t('adminApp.leads.convertClient')}</option>
                      {clientsQuery.data?.map((client: ProfileRow) => (
                        <option key={client.id} value={client.id}>
                          {client.full_name || client.email || client.id}
                        </option>
                      ))}
                    </select>
                  </AdminField>
                  <AdminField label={t('adminApp.leads.convertProjectTitle')}>
                    <input
                      type="text"
                      value={convertTitle}
                      maxLength={200}
                      onChange={(event) => setConvertTitle(event.target.value)}
                      className={adminInputClass}
                    />
                  </AdminField>
                  <AdminField label={t('adminApp.leads.convertDescription')}>
                    <textarea
                      rows={4}
                      value={convertDescription}
                      maxLength={3000}
                      onChange={(event) => setConvertDescription(event.target.value)}
                      className={adminTextareaClass}
                    />
                  </AdminField>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      className="min-h-11"
                      disabled={convertMutation.isPending || !convertTitle.trim()}
                      onClick={submitConvert}
                    >
                      <Plus aria-hidden="true" className="size-4" />
                      {convertMutation.isPending ? t('adminApp.saving') : t('adminApp.leads.convert')}
                    </Button>
                    <Button type="button" size="sm" variant="ghost" className="min-h-11" onClick={() => setConvertOpen(false)}>
                      {t('adminApp.cancel')}
                    </Button>
                  </div>
                </div>
              )}
            </section>
          </div>
        </AdminModal>
      ) : null}

    </div>
  )
}
