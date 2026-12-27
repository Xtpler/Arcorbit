import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, Check, MessageSquare, Send } from 'lucide-react'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { formatDate as formatWesternDate } from '@/lib/format'
import { AdminBadge, AdminQueryState, adminInputClass, adminTextareaClass } from '@/components/admin/admin-ui'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/use-auth'
import {
  fetchAdminClients,
  fetchAdminMessages,
  fetchAdminProjectMessages,
  fetchAdminProjects,
  markAdminMessagesRead,
  sendAdminMessage,
} from '@/lib/supabase/admin'
import { supabase } from '@/lib/supabase/client'
import type { MessageRow, ProjectRow } from '@/lib/supabase/database.types'

function formatDate(value: string, locale: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return formatWesternDate(date, locale)
}

export function MessagesManager({ focusId }: { focusId?: string }) {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const locale = i18n.resolvedLanguage === 'ar' ? 'ar' : 'en'
  const [selectedProjectId, setSelectedProjectId] = useState(focusId ?? '')
  const [mobileThreadOpen, setMobileThreadOpen] = useState(Boolean(focusId))
  const [search, setSearch] = useState('')
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [body, setBody] = useState('')

  useEffect(() => {
    if (focusId) {
      setSelectedProjectId(focusId)
      setMobileThreadOpen(true)
    }
  }, [focusId])

  const projectsQuery = useQuery({ queryKey: ['admin-projects'], queryFn: fetchAdminProjects })
  const clientsQuery = useQuery({ queryKey: ['admin-clients'], queryFn: fetchAdminClients })
  const messagesQuery = useQuery({ queryKey: ['admin-messages'], queryFn: fetchAdminMessages })

  const projects = useMemo(() => projectsQuery.data ?? [], [projectsQuery.data])
  const messages = useMemo(() => messagesQuery.data ?? [], [messagesQuery.data])
  const clients = useMemo(() => clientsQuery.data ?? [], [clientsQuery.data])

  const threads = useMemo(() => {
    const byProject = new Map<string, MessageRow[]>()
    for (const message of messages) {
      const list = byProject.get(message.project_id) ?? []
      list.push(message)
      byProject.set(message.project_id, list)
    }
    return projects
      .map((project) => {
        const threadMessages = (byProject.get(project.id) ?? []).slice().sort((a, b) => a.created_at.localeCompare(b.created_at))
        const last = threadMessages[threadMessages.length - 1]
        const unreadCount = threadMessages.filter((message) => message.sender_id !== user?.id && !message.admin_read_at).length
        return { project, messages: threadMessages, last, unreadCount }
      })
      .filter((thread) => thread.messages.length > 0 || thread.project.id === selectedProjectId)
      .sort((a, b) => {
        const aTime = a.last?.created_at ?? a.project.updated_at
        const bTime = b.last?.created_at ?? b.project.updated_at
        return bTime.localeCompare(aTime)
      })
  }, [messages, projects, selectedProjectId, user?.id])

  const filteredThreads = useMemo(() => {
    const term = search.trim().toLowerCase()
    return threads.filter((thread) => {
      if (unreadOnly && thread.unreadCount === 0) return false
      if (!term) return true
      const client = clients.find((item) => item.id === thread.project.client_id)
      return thread.project.title.toLowerCase().includes(term) ||
        (client?.full_name ?? '').toLowerCase().includes(term) ||
        (client?.email ?? '').toLowerCase().includes(term) ||
        (thread.last?.body ?? '').toLowerCase().includes(term)
    })
  }, [clients, search, threads, unreadOnly])

  const activeProject: ProjectRow | undefined = projects.find((project) => project.id === selectedProjectId)
  const selectedId = activeProject?.id ?? ''
  const activeClient = clients.find((client) => client.id === activeProject?.client_id)

  const threadQuery = useQuery({
    queryKey: ['admin-project-messages', selectedId],
    queryFn: () => fetchAdminProjectMessages(selectedId),
    enabled: Boolean(selectedId),
  })

  const threadMessages = useMemo(
    () => (threadQuery.data ?? []).slice().sort((a, b) => a.created_at.localeCompare(b.created_at)),
    [threadQuery.data],
  )
  const unreadInActive = threadMessages.filter((message) => message.sender_id !== user?.id && !message.admin_read_at).length

  const markReadMutation = useMutation({
    mutationFn: (projectId: string) => {
      if (!user) throw new Error('auth_required')
      return markAdminMessagesRead(projectId, user.id)
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-messages'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-project-messages', selectedId] }),
        queryClient.invalidateQueries({ queryKey: ['admin-nav-counts'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-overview'] }),
      ])
    },
    onError: () => toast.error(t('adminApp.messages.markReadFailed')),
  })

  useEffect(() => {
    if (!selectedId || !user || unreadInActive === 0 || markReadMutation.isPending) return
    markReadMutation.mutate(selectedId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, unreadInActive, user?.id])

  useEffect(() => {
    if (!user) return
    const channel = supabase
      .channel('admin-messages-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, () => {
        void queryClient.invalidateQueries({ queryKey: ['admin-messages'] })
        void queryClient.invalidateQueries({ queryKey: ['admin-project-messages'] })
        void queryClient.invalidateQueries({ queryKey: ['admin-nav-counts'] })
        void queryClient.invalidateQueries({ queryKey: ['admin-overview'] })
      })
    channel.subscribe()
    return () => {
      void supabase.removeChannel(channel)
    }
  }, [queryClient, user])

  const sendMutation = useMutation({
    mutationFn: (text: string) => {
      if (!user || !selectedId) throw new Error('auth_required')
      return sendAdminMessage(selectedId, user.id, text)
    },
    onMutate: async (text) => {
      await queryClient.cancelQueries({ queryKey: ['admin-project-messages', selectedId] })
      const previousThread = queryClient.getQueryData<MessageRow[]>(['admin-project-messages', selectedId])
      const optimistic: MessageRow = {
        id: `temp-${crypto.randomUUID()}`,
        project_id: selectedId,
        sender_id: user?.id ?? '',
        body: text.trim(),
        admin_read_at: new Date().toISOString(),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }
      queryClient.setQueryData<MessageRow[]>(['admin-project-messages', selectedId], (old) => [...(old ?? []), optimistic])
      return { previousThread }
    },
    onError: (_error, _text, context) => {
      if (context?.previousThread) {
        queryClient.setQueryData(['admin-project-messages', selectedId], context.previousThread)
      }
      toast.error(t('adminApp.messages.sendFailed'))
    },
    onSuccess: () => {
      setBody('')
      toast.success(t('adminApp.messages.sent'))
    },
    onSettled: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-project-messages', selectedId] }),
        queryClient.invalidateQueries({ queryKey: ['admin-messages'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-nav-counts'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-overview'] }),
      ])
    },
  })

  function selectThread(projectId: string) {
    setSelectedProjectId(projectId)
    setMobileThreadOpen(true)
    setBody('')
  }

  function sendReply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmed = body.trim()
    if (!trimmed || !selectedId) return
    sendMutation.mutate(trimmed)
  }

  const listLoading = projectsQuery.isPending || messagesQuery.isPending
  const listError = projectsQuery.isError || messagesQuery.isError

  return (
    <div className="space-y-5">
      <header>
        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t('adminApp.messages.title')}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t('adminApp.messages.subtitle')}</p>
      </header>

      <div className="grid gap-5 lg:grid-cols-[minmax(17rem,22rem)_minmax(0,1fr)]">
        <section className={`${mobileThreadOpen && selectedId ? 'hidden lg:block' : 'block'} space-y-3`}>
          <div className="space-y-2 rounded-card border border-line bg-card p-3">
            <label className="block">
              <span className="sr-only">{t('adminApp.messages.searchPlaceholder')}</span>
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={t('adminApp.messages.searchPlaceholder')}
                className={adminInputClass}
              />
            </label>
            <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-button border border-line bg-background px-3 text-sm">
              <input
                type="checkbox"
                checked={unreadOnly}
                onChange={(event) => setUnreadOnly(event.target.checked)}
                className="size-4 accent-primary"
              />
              {t('adminApp.messages.unreadOnly')}
            </label>
          </div>

          <AdminQueryState
            loading={listLoading}
            error={listError}
            empty={filteredThreads.length === 0}
            onRetry={() => {
              void projectsQuery.refetch()
              void messagesQuery.refetch()
            }}
            emptyTitle={threads.length === 0 ? t('adminApp.messages.emptyTitle') : t('adminApp.messages.noThreads')}
            emptyHint={threads.length === 0 ? t('adminApp.messages.emptyHint') : undefined}
          >
            <ul className="space-y-2">
              {filteredThreads.map((thread) => {
                const client = clients.find((item) => item.id === thread.project.client_id)
                const isActive = thread.project.id === selectedId
                return (
                  <li key={thread.project.id}>
                    <button
                      type="button"
                      onClick={() => selectThread(thread.project.id)}
                      className={`flex min-h-11 w-full flex-col gap-1 rounded-card border p-3 text-start transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                        isActive ? 'border-ring/60 bg-card-strong' : 'border-line bg-card hover:bg-card-strong/60'
                      }`}
                    >
                      <span className="flex w-full items-start justify-between gap-2">
                        <span className="min-w-0 truncate text-sm font-semibold">{thread.project.title}</span>
                        {thread.unreadCount > 0 ? (
                          <AdminBadge tone="violet">{t('adminApp.messages.unreadBadge', { count: thread.unreadCount })}</AdminBadge>
                        ) : null}
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {client?.full_name || client?.email || t('adminApp.messages.clientLabel')}
                      </span>
                      {thread.last ? (
                        <span className="mt-0.5 flex w-full items-center justify-between gap-2 text-xs text-muted-foreground">
                          <span dir="auto" className="min-w-0 truncate">{thread.last.body}</span>
                          <time className="shrink-0 text-[11px]">{formatDate(thread.last.created_at, locale)}</time>
                        </span>
                      ) : null}
                    </button>
                  </li>
                )
              })}
            </ul>
          </AdminQueryState>
        </section>

        <section className={`${mobileThreadOpen && selectedId ? 'block' : 'hidden lg:block'} min-h-[24rem] rounded-card border border-line bg-card`}>
          {!selectedId ? (
            <div className="flex h-full min-h-[24rem] flex-col items-center justify-center gap-2 p-8 text-center">
              <MessageSquare aria-hidden="true" className="size-8 text-muted-foreground" />
              <p className="text-sm font-medium">{t('adminApp.messages.selectThread')}</p>
              <p className="max-w-sm text-xs text-muted-foreground">{t('adminApp.messages.emptyHint')}</p>
            </div>
          ) : (
            <div className="flex min-h-[24rem] flex-col">
              <header className="flex flex-wrap items-start justify-between gap-2 border-b border-line p-4">
                <div className="flex min-w-0 items-start gap-2">
                  <button
                    type="button"
                    onClick={() => setMobileThreadOpen(false)}
                    aria-label={t('adminApp.messages.backToList')}
                    className="mt-0.5 inline-flex size-10 shrink-0 items-center justify-center rounded-button border border-line text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:hidden"
                  >
                    <ArrowRight aria-hidden="true" className="size-4 rtl:rotate-180" />
                  </button>
                  <div className="min-w-0">
                    <h3 className="truncate font-semibold">{activeProject?.title}</h3>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      {activeClient?.full_name || activeClient?.email || t('adminApp.messages.clientLabel')}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {unreadInActive > 0 ? (
                    <AdminBadge tone="violet">{t('adminApp.messages.unreadBadge', { count: unreadInActive })}</AdminBadge>
                  ) : null}
                  {unreadInActive > 0 ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      className="min-h-10"
                      disabled={markReadMutation.isPending}
                      onClick={() => markReadMutation.mutate(selectedId)}
                    >
                      <Check aria-hidden="true" className="size-3.5" />
                      {t('adminApp.messages.markRead')}
                    </Button>
                  ) : null}
                </div>
              </header>

              <div className="flex-1 overflow-y-auto p-4">
                {threadQuery.isPending ? (
                  <div className="space-y-3" aria-hidden="true">
                    <div className="h-16 w-2/3 animate-pulse rounded-card bg-card-strong/60" />
                    <div className="ms-auto h-16 w-1/2 animate-pulse rounded-card bg-card-strong/60" />
                    <p role="status" className="text-sm text-muted-foreground">{t('adminApp.messages.loadingThread')}</p>
                  </div>
                ) : threadQuery.isError ? (
                  <div role="alert" className="rounded-card border border-line bg-background p-4 text-sm">
                    <p className="font-medium">{t('adminApp.messages.errorTitle')}</p>
                    <p className="mt-1 text-muted-foreground">{t('adminApp.messages.errorHint')}</p>
                    <Button type="button" size="sm" variant="secondary" className="mt-3 min-h-10" onClick={() => void threadQuery.refetch()}>
                      {t('adminApp.retry')}
                    </Button>
                  </div>
                ) : threadMessages.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center gap-1 py-8 text-center">
                    <p className="text-sm font-medium">{t('adminApp.messages.noMessages')}</p>
                    <p className="text-xs text-muted-foreground">{t('adminApp.messages.noMessagesHint')}</p>
                  </div>
                ) : (
                  <ol className="space-y-3">
                    {threadMessages.map((message) => {
                      const mine = message.sender_id === user?.id
                      const pending = message.id.startsWith('temp-')
                      return (
                        <li
                          key={message.id}
                          className={`max-w-[92%] rounded-card border p-3 sm:max-w-[80%] ${
                            mine ? 'ms-auto border-primary/40 bg-primary/10' : 'border-line bg-background'
                          } ${pending ? 'opacity-70' : ''}`}
                        >
                          <p className="text-xs font-medium text-accent-text">
                            {mine ? t('adminApp.messages.you') : t('adminApp.messages.clientLabel')}
                          </p>
                          <p dir="auto" className="mt-1 whitespace-pre-wrap break-words text-sm">{message.body}</p>
                          <time className="mt-1.5 block text-[11px] text-muted-foreground">
                            {pending ? t('adminApp.saving') : formatDate(message.created_at, locale)}
                          </time>
                        </li>
                      )
                    })}
                  </ol>
                )}
              </div>

              <form className="border-t border-line p-4" onSubmit={sendReply}>
                <label htmlFor="admin-message-reply" className="sr-only">{t('adminApp.messages.placeholder')}</label>
                <textarea
                  id="admin-message-reply"
                  value={body}
                  onChange={(event) => setBody(event.target.value)}
                  maxLength={5000}
                  rows={3}
                  dir="auto"
                  placeholder={t('adminApp.messages.placeholder')}
                  className={adminTextareaClass}
                />
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] text-muted-foreground">{t('adminApp.messages.realtimeHint')}</p>
                  <Button type="submit" className="min-h-11" disabled={!body.trim() || sendMutation.isPending}>
                    <Send aria-hidden="true" className="size-4" />
                    {sendMutation.isPending ? t('adminApp.saving') : t('adminApp.messages.send')}
                  </Button>
                </div>
              </form>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
