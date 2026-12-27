import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { FolderKanban, Inbox, MessageSquare, Plus, StickyNote, User } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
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
  createAdminClientNote,
  fetchAdminClientNotes,
  fetchAdminClients,
  fetchAdminLeads,
  fetchAdminMessages,
  fetchAdminProjects,
  updateAdminClientName,
} from '@/lib/supabase/admin'
import type { ClientNoteRow, ProfileRow, ProjectRequestRow, ProjectRow } from '@/lib/supabase/database.types'

function formatDate(value: string, locale: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return formatWesternDate(date, locale)
}

export function ClientsManager({
  focusId,
  onNavigate,
}: {
  focusId?: string
  onNavigate: (id: string, params?: Record<string, string>) => void
}) {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const locale = i18n.resolvedLanguage === 'ar' ? 'ar' : 'en'
  const [search, setSearch] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(focusId ?? null)
  const [noteText, setNoteText] = useState('')
  const [nameDraft, setNameDraft] = useState('')

  useEffect(() => {
    if (focusId) setSelectedId(focusId)
  }, [focusId])

  const clientsQuery = useQuery({ queryKey: ['admin-clients'], queryFn: fetchAdminClients })
  const leadsQuery = useQuery({ queryKey: ['admin-leads'], queryFn: fetchAdminLeads })
  const projectsQuery = useQuery({ queryKey: ['admin-projects'], queryFn: fetchAdminProjects })
  const notesQuery = useQuery({ queryKey: ['admin-client-notes'], queryFn: fetchAdminClientNotes })
  const messagesQuery = useQuery({ queryKey: ['admin-messages'], queryFn: fetchAdminMessages })

  const clients = useMemo(() => clientsQuery.data ?? [], [clientsQuery.data])
  const selected = clients.find((client) => client.id === selectedId) ?? null

  useEffect(() => {
    setNameDraft(selected?.full_name ?? '')
    setNoteText('')
  }, [selected?.id, selected?.full_name])

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return clients
    return clients.filter((client) =>
      (client.full_name ?? '').toLowerCase().includes(term) ||
      (client.email ?? '').toLowerCase().includes(term),
    )
  }, [clients, search])

  const clientProjects = (projectsQuery.data ?? []).filter((project) => project.client_id === selectedId)
  const projectIds = new Set(clientProjects.map((project) => project.id))
  const clientRequests = (leadsQuery.data ?? []).filter((request) =>
    request.user_id === selectedId ||
    (Boolean(selected?.email) && request.email?.toLowerCase() === selected?.email?.toLowerCase()),
  )
  const clientNotes = (notesQuery.data ?? []).filter((note) => note.client_id === selectedId)
  const clientMessages = (messagesQuery.data ?? [])
    .filter((message) => projectIds.has(message.project_id))
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, 8)

  const nameMutation = useMutation({
    mutationFn: (values: { id: string; fullName: string }) =>
      updateAdminClientName(values.id, values.fullName),
    onMutate: async (values) => {
      await queryClient.cancelQueries({ queryKey: ['admin-clients'] })
      const previous = queryClient.getQueryData<ProfileRow[]>(['admin-clients'])
      queryClient.setQueryData<ProfileRow[]>(['admin-clients'], (old) =>
        (old ?? []).map((client) =>
          client.id === values.id ? { ...client, full_name: values.fullName.trim() } : client,
        ),
      )
      return { previous }
    },
    onError: (_error, _values, context) => {
      if (context?.previous) queryClient.setQueryData(['admin-clients'], context.previous)
      toast.error(t('adminApp.actionError'))
    },
    onSuccess: () => toast.success(t('adminApp.clients.nameUpdated')),
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin-clients'] })
    },
  })

  const noteMutation = useMutation({
    mutationFn: (values: { clientId: string; body: string }) => {
      if (!user) throw new Error('auth_required')
      return createAdminClientNote(values.clientId, user.id, values.body)
    },
    onSuccess: async () => {
      setNoteText('')
      toast.success(t('adminApp.clients.noteAdded'))
      await queryClient.invalidateQueries({ queryKey: ['admin-client-notes'] })
    },
    onError: () => toast.error(t('adminApp.actionError')),
  })

  const loading = clientsQuery.isPending
  const error = clientsQuery.isError

  return (
    <div className="space-y-5">
      <header>
        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t('adminApp.clients.title')}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t('adminApp.clients.subtitle')}</p>
      </header>

      <section className="rounded-card border border-line bg-card p-4">
        <label className="block">
          <span className="sr-only">{t('adminApp.clients.searchPlaceholder')}</span>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t('adminApp.clients.searchPlaceholder')}
            className="block min-h-11 w-full rounded-button border border-line bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
        <p className="mt-2 text-xs text-muted-foreground">
          {t('adminApp.clients.clientCount', { count: filtered.length })}
        </p>
      </section>

      <AdminQueryState
        loading={loading}
        error={error}
        empty={filtered.length === 0}
        onRetry={() => void clientsQuery.refetch()}
        emptyTitle={clients.length === 0 ? t('adminApp.clients.emptyTitle') : t('adminApp.clients.noRequests')}
        emptyHint={clients.length === 0 ? t('adminApp.clients.emptyHint') : undefined}
      >
        <>
          <div className="hidden overflow-x-auto rounded-card border border-line bg-card md:block">
            <table className="w-full min-w-[36rem] text-sm">
              <thead>
                <tr className="border-b border-line bg-background/40 text-xs text-muted-foreground">
                  <th scope="col" className="py-2.5 pe-3 ps-4 text-start font-medium">{t('adminApp.clients.fullName')}</th>
                  <th scope="col" className="py-2.5 pe-3 text-start font-medium">{t('adminApp.leads.email')}</th>
                  <th scope="col" className="py-2.5 pe-3 text-start font-medium">{t('adminApp.clients.joined', { date: '' }).trim()}</th>
                  <th scope="col" className="py-2.5 pe-4 text-end font-medium">{t('adminApp.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((client) => (
                  <tr key={client.id} className="border-b border-line last:border-0 hover:bg-card-strong/50">
                    <td className="py-3 pe-3 ps-4">
                      <p className="font-medium">{client.full_name || t('adminApp.clients.unassigned')}</p>
                    </td>
                    <td dir="ltr" className="py-3 pe-3 text-start text-muted-foreground">{client.email || t('adminApp.clients.noEmail')}</td>
                    <td className="whitespace-nowrap py-3 pe-3 text-xs text-muted-foreground">
                      {formatDate(client.created_at, locale)}
                    </td>
                    <td className="py-3 pe-4 text-end">
                      <Button type="button" size="sm" variant="secondary" className="min-h-10" onClick={() => setSelectedId(client.id)}>
                        {t('adminApp.clients.viewDetails')}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="space-y-2 md:hidden">
            {filtered.map((client) => (
              <li key={client.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(client.id)}
                  className="block min-h-11 w-full rounded-card border border-line bg-card p-3 text-start hover:bg-card-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="min-w-0 truncate font-semibold">{client.full_name || t('adminApp.clients.unassigned')}</span>
                    <User aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                  </span>
                  <span dir="ltr" className="mt-0.5 block truncate text-start text-xs text-muted-foreground">
                    {client.email || t('adminApp.clients.noEmail')}
                  </span>
                  <span className="mt-1 block text-xs text-muted-foreground">
                    {t('adminApp.clients.joined', { date: formatDate(client.created_at, locale) })}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      </AdminQueryState>

      {selected ? (
        <AdminModal
          open
          onClose={() => setSelectedId(null)}
          title={selected.full_name || t('adminApp.clients.unassigned')}
          description={selected.email || t('adminApp.clients.noEmail')}
          placement="end"
          footer={(
            <Button type="button" variant="secondary" className="min-h-11" onClick={() => setSelectedId(null)}>
              {t('adminApp.close')}
            </Button>
          )}
        >
          <div className="space-y-4">
            <section className="rounded-card border border-line bg-background p-3 sm:p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t('adminApp.clients.profile')}</h3>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                <AdminBadge tone="neutral">{t('adminApp.clients.joined', { date: formatDate(selected.created_at, locale) })}</AdminBadge>
              </div>
              <div className="mt-3 space-y-3">
                <AdminField label={t('adminApp.clients.fullName')} hint={t('adminApp.clients.editName')}>
                  <input
                    type="text"
                    value={nameDraft}
                    maxLength={120}
                    onChange={(event) => setNameDraft(event.target.value)}
                    className={adminInputClass}
                  />
                </AdminField>
                <Button
                  type="button"
                  size="sm"
                  className="min-h-11"
                  disabled={nameMutation.isPending || nameDraft.trim() === (selected.full_name ?? '').trim()}
                  onClick={() => nameMutation.mutate({ id: selected.id, fullName: nameDraft })}
                >
                  {nameMutation.isPending ? t('adminApp.saving') : t('adminApp.clients.saveName')}
                </Button>
              </div>
            </section>

            <section className="rounded-card border border-line bg-background p-3 sm:p-4">
              <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <Inbox aria-hidden="true" className="size-3.5" />
                {t('adminApp.clients.requests')} ({clientRequests.length})
              </h3>
              {clientRequests.length === 0 ? (
                <p className="mt-2 text-sm text-muted-foreground">{t('adminApp.clients.noRequests')}</p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {clientRequests.map((request: ProjectRequestRow) => (
                    <li key={request.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedId(null)
                          onNavigate('leads', { focus: request.id })
                        }}
                        className="flex min-h-11 w-full items-center justify-between gap-2 rounded-button border border-line bg-card px-3 py-2 text-start text-sm hover:bg-card-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <span className="min-w-0">
                          <span className="block truncate font-medium">{request.service || t('adminApp.leads.unknownService')}</span>
                          <span className="block text-xs text-muted-foreground">{formatDate(request.created_at, locale)}</span>
                        </span>
                        <AdminBadge tone={request.status === 'new' ? 'violet' : 'neutral'}>
                          {t(`adminApp.leadStatuses.${request.status}`)}
                        </AdminBadge>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-card border border-line bg-background p-3 sm:p-4">
              <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <FolderKanban aria-hidden="true" className="size-3.5" />
                {t('adminApp.clients.projects')} ({clientProjects.length})
              </h3>
              {clientProjects.length === 0 ? (
                <p className="mt-2 text-sm text-muted-foreground">{t('adminApp.clients.noProjects')}</p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {clientProjects.map((project: ProjectRow) => (
                    <li key={project.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedId(null)
                          onNavigate('projects', { focus: project.id })
                        }}
                        className="flex min-h-11 w-full items-center justify-between gap-2 rounded-button border border-line bg-card px-3 py-2 text-start text-sm hover:bg-card-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <span className="min-w-0">
                          <span className="block truncate font-medium">{project.title}</span>
                          <span className="block text-xs text-muted-foreground">{project.progress}%</span>
                        </span>
                        <AdminBadge tone={project.status === 'completed' ? 'success' : 'cyan'}>
                          {t(`adminApp.projectStatuses.${project.status}`)}
                        </AdminBadge>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-card border border-line bg-background p-3 sm:p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <MessageSquare aria-hidden="true" className="size-3.5" />
                  {t('adminApp.clients.messages')} ({clientMessages.length})
                </h3>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  className="min-h-10"
                  onClick={() => {
                    const firstProjectId = clientProjects[0]?.id
                    setSelectedId(null)
                    onNavigate('messages', firstProjectId ? { focus: firstProjectId } : undefined)
                  }}
                >
                  {t('adminApp.clients.openMessages')}
                </Button>
              </div>
              {messagesQuery.isPending ? (
                <p role="status" className="mt-2 text-sm text-muted-foreground">{t('adminApp.clients.loading')}</p>
              ) : clientMessages.length === 0 ? (
                <p className="mt-2 text-sm text-muted-foreground">{t('adminApp.clients.noMessages')}</p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {clientMessages.map((message) => (
                    <li key={message.id} className="rounded-button border border-line bg-card p-3">
                      <p dir="auto" className="line-clamp-3 whitespace-pre-wrap break-words text-sm">{message.body}</p>
                      <p className="mt-1 text-[11px] text-muted-foreground">{formatDate(message.created_at, locale)}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-card border border-line bg-background p-3 sm:p-4">
              <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <StickyNote aria-hidden="true" className="size-3.5" />
                {t('adminApp.clients.notes')}
              </h3>
              {clientNotes.length === 0 ? (
                <p className="mt-2 text-sm text-muted-foreground">{t('adminApp.clients.notesEmpty')}</p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {clientNotes.map((note: ClientNoteRow) => (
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
                <AdminField label={t('adminApp.clients.addNote')}>
                  <textarea
                    rows={3}
                    value={noteText}
                    maxLength={3000}
                    onChange={(event) => setNoteText(event.target.value)}
                    placeholder={t('adminApp.clients.notePlaceholder')}
                    className={adminTextareaClass}
                  />
                </AdminField>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  className="min-h-11"
                  disabled={!noteText.trim() || noteMutation.isPending}
                  onClick={() => noteMutation.mutate({ clientId: selected.id, body: noteText.trim() })}
                >
                  <Plus aria-hidden="true" className="size-4" />
                  {t('adminApp.clients.addNote')}
                </Button>
              </div>
            </section>
          </div>
        </AdminModal>
      ) : null}
    </div>
  )
}
