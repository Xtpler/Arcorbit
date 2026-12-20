import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Send } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { ContentState } from '@/components/content/content-state'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/use-auth'
import {
  fetchAdminProjectMessages,
  fetchAdminProjects,
  sendAdminMessage,
} from '@/lib/supabase/admin'
import { useProjectRealtime } from '@/lib/supabase/projects'

export function MessagesManager() {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const [projectId, setProjectId] = useState('')
  const [body, setBody] = useState('')
  const [actionError, setActionError] = useState('')
  const projectsQuery = useQuery({
    queryKey: ['admin-projects'],
    queryFn: fetchAdminProjects,
  })
  const selectedProjectId = projectsQuery.data?.some((project) => project.id === projectId)
    ? projectId
    : projectsQuery.data?.[0]?.id ?? ''
  const messagesQuery = useQuery({
    queryKey: ['project-messages', selectedProjectId],
    queryFn: () => fetchAdminProjectMessages(selectedProjectId),
    enabled: Boolean(selectedProjectId),
  })
  useProjectRealtime(selectedProjectId)

  const sendMutation = useMutation({
    mutationFn: async (message: string) => {
      if (!user || !selectedProjectId) {
        throw new Error(t('admin.actionError'))
      }
      await sendAdminMessage(selectedProjectId, user.id, message)
    },
    onSuccess: async () => {
      setBody('')
      setActionError('')
      await queryClient.invalidateQueries({
        queryKey: ['project-messages', selectedProjectId],
      })
      toast.success(t('notifications.messageSent'))
    },
    onError: () => {
      setActionError(t('admin.actionError'))
      toast.error(t('admin.actionError'))
    },
  })
  const dateFormatter = new Intl.DateTimeFormat(i18n.resolvedLanguage, {
    dateStyle: 'medium',
    timeStyle: 'short',
  })

  function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmed = body.trim()
    if (!trimmed) {
      setActionError(t('portal.messageRequired'))
      return
    }
    sendMutation.mutate(trimmed)
  }

  return (
    <section>
      <h1 className="text-2xl font-semibold">{t('admin.messages')}</h1>
      <label className="mt-4 block max-w-lg text-sm font-medium">
        {t('admin.projects')}
        <select
          value={selectedProjectId}
          onChange={(event) => setProjectId(event.target.value)}
          className="mt-1 h-11 w-full rounded-button border border-line bg-background px-3 text-sm"
        >
          <option value="">{t('admin.empty')}</option>
          {projectsQuery.data?.map((project) => (
            <option key={project.id} value={project.id}>{project.title}</option>
          ))}
        </select>
      </label>

      <ContentState
        loading={projectsQuery.isPending || (Boolean(selectedProjectId) && messagesQuery.isPending)}
        error={projectsQuery.isError || (Boolean(selectedProjectId) && messagesQuery.isError)}
        empty={false}
      />
      {projectsQuery.data?.length === 0 && !projectsQuery.isPending && !projectsQuery.isError ? (
        <p className="mt-4 rounded-card border border-line bg-card p-5 text-sm text-muted-foreground">
          {t('admin.empty')}
        </p>
      ) : null}
      {selectedProjectId && messagesQuery.data?.length === 0 && !messagesQuery.isPending && !messagesQuery.isError ? (
        <p className="mt-4 rounded-card border border-line bg-card p-5 text-sm text-muted-foreground">
          {t('portal.noMessages')}
        </p>
      ) : null}
      {messagesQuery.data?.length ? (
        <ol className="mt-5 space-y-3">
          {messagesQuery.data.map((message) => (
            <li
              key={message.id}
              className={`max-w-3xl rounded-card border border-line p-4 ${message.sender_id === user?.id ? 'ms-auto bg-cyan/5' : 'bg-card'}`}
            >
              <p className="text-xs font-medium text-accent-text">
                {message.sender_id === user?.id ? t('admin.title') : t('admin.client')}
              </p>
              <p dir="auto" className="mt-2 whitespace-pre-wrap text-sm">{message.body}</p>
              <time className="mt-2 block text-xs text-muted-foreground">
                {dateFormatter.format(new Date(message.created_at))}
              </time>
            </li>
          ))}
        </ol>
      ) : null}
      {selectedProjectId ? (
        <form className="mt-5 rounded-card border border-line bg-card p-4" onSubmit={sendMessage}>
          <label htmlFor="admin-message" className="sr-only">{t('admin.messagePlaceholder')}</label>
          <textarea
            id="admin-message"
            value={body}
            onChange={(event) => setBody(event.target.value)}
            maxLength={5000}
            rows={4}
            dir="auto"
            placeholder={t('admin.messagePlaceholder')}
            className="w-full rounded-button border border-line bg-background p-3 text-sm"
          />
          {actionError ? <p role="alert" className="mt-2 text-sm text-glow">{actionError}</p> : null}
          <div className="mt-3 flex justify-end">
            <Button type="submit" disabled={sendMutation.isPending}>
              <Send aria-hidden="true" className="size-4" />
              {sendMutation.isPending ? t('portal.sendingMessage') : t('admin.send')}
            </Button>
          </div>
        </form>
      ) : null}
    </section>
  )
}
