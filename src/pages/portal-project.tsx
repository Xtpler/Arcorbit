import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Download, Send, Upload } from 'lucide-react'
import { useState, type ChangeEvent, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { useParams } from 'react-router-dom'

import { formatShortDate } from '@/lib/format'
import { ProjectPreviewPanel } from '@/components/builder/project-preview-panel'
import { ContentState } from '@/components/content/content-state'
import { PortalFrame } from '@/components/portal/portal-frame'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/use-auth'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { getAllowedUploadExtension, getSafeUploadName } from '@/lib/file-validation'
import {
  fetchProject,
  fetchProjectFiles,
  fetchProjectMessages,
  fetchProjectMilestones,
  useProjectRealtime,
} from '@/lib/supabase/projects'
import { supabase } from '@/lib/supabase/client'

const MAX_FILE_BYTES = 10 * 1024 * 1024

export function PortalProjectPage() {
  const { t, i18n } = useTranslation()
  const { projectId } = useParams()
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const [message, setMessage] = useState('')
  const [actionError, setActionError] = useState('')
  const [fileError, setFileError] = useState('')

  const projectQuery = useQuery({
    queryKey: ['project', projectId],
    queryFn: () => fetchProject(projectId!),
    enabled: Boolean(projectId),
  })
  const milestonesQuery = useQuery({
    queryKey: ['project-milestones', projectId],
    queryFn: () => fetchProjectMilestones(projectId!),
    enabled: Boolean(projectId),
  })
  const filesQuery = useQuery({
    queryKey: ['project-files', projectId],
    queryFn: () => fetchProjectFiles(projectId!),
    enabled: Boolean(projectId),
  })
  const messagesQuery = useQuery({
    queryKey: ['project-messages', projectId],
    queryFn: () => fetchProjectMessages(projectId!),
    enabled: Boolean(projectId),
  })
  useProjectRealtime(projectId)
  useDocumentTitle(projectQuery.data?.title ?? t('portal.project'))

  const messageMutation = useMutation({
    mutationFn: async (body: string) => {
      if (!user || !projectId) {
        throw new Error(t('portal.actionError'))
      }
      const { error } = await supabase.from('messages').insert({
        project_id: projectId,
        sender_id: user.id,
        body,
      })
      if (error) {
        throw error
      }
    },
    onSuccess: async () => {
      setMessage('')
      await queryClient.invalidateQueries({
        queryKey: ['project-messages', projectId],
      })
      toast.success(t('notifications.messageSent'))
    },
    onError: () => {
      setActionError(t('portal.actionError'))
      toast.error(t('portal.actionError'))
    },
  })
  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      if (!user || !projectId) {
        throw new Error(t('portal.actionError'))
      }
      if (file.size > MAX_FILE_BYTES) {
        throw new Error(t('portal.uploadTooLarge'))
      }
      const extension = getAllowedUploadExtension(file)
      if (!extension) {
        throw new Error(t('portal.uploadNotAllowed'))
      }
      const safeName = getSafeUploadName(file, extension)
      const storagePath = `${user.id}/${projectId}/${crypto.randomUUID()}.${extension}`
      const { error: uploadError } = await supabase.storage
        .from('project-files')
        .upload(storagePath, file, {
          contentType: file.type,
          upsert: false,
        })
      if (uploadError) {
        throw uploadError
      }

      const { error: insertError } = await supabase
        .from('project_files')
        .insert({
          project_id: projectId,
          user_id: user.id,
          storage_path: storagePath,
          file_name: safeName,
        })
      if (insertError) {
        const { error: cleanupError } = await supabase.storage
          .from('project-files')
          .remove([storagePath])
        if (cleanupError) {
          console.error('Failed to remove project upload after metadata error:', cleanupError.message)
          throw new Error(t('portal.actionError'))
        }
        throw insertError
      }
    },
    onSuccess: async () => {
      setFileError('')
      await queryClient.invalidateQueries({ queryKey: ['project-files', projectId] })
      toast.success(t('notifications.uploaded'))
    },
    onError: () => {
      setFileError(t('portal.actionError'))
      toast.error(t('notifications.uploadFailed'))
    },
  })

  const milestones = milestonesQuery.data ?? []
  const completedCount = milestones.filter((milestone) => milestone.completed_at).length
  const progress = milestones.length === 0
    ? 0
    : Math.round((completedCount / milestones.length) * 100)
  const dateFormatter = { format: (value: string | number | Date) => formatShortDate(value, i18n.resolvedLanguage) }

  function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const body = message.trim()
    setActionError('')
    if (!body) {
      setActionError(t('portal.messageRequired'))
      return
    }
    messageMutation.mutate(body)
  }

  function uploadFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    setFileError('')
    if (file) {
      uploadMutation.mutate(file)
    }
  }

  async function downloadFile(storagePath: string, fileName: string) {
    setFileError('')
    try {
      const { data, error } = await supabase.storage
        .from('project-files')
        .createSignedUrl(storagePath, 60)
      if (error) {
        setFileError(error.message)
        return
      }
      const anchor = document.createElement('a')
      anchor.href = data.signedUrl
      anchor.target = '_blank'
      anchor.rel = 'noreferrer'
      anchor.download = fileName
      anchor.click()
    } catch {
      setFileError(t('portal.downloadError'))
    }
  }

  return (
    <PortalFrame>
      <ContentState
        loading={projectQuery.isPending}
        error={projectQuery.isError || !projectId}
        empty={false}
      />
      {projectQuery.data ? (
        <>
          <header className="rounded-card border border-line bg-card p-5 sm:p-7">
            <p className="text-sm text-accent-text">{t('portal.project')}</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight">
              {projectQuery.data.title}
            </h1>
            {projectQuery.data.description ? (
              <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted-foreground">
                {projectQuery.data.description}
              </p>
            ) : null}
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <span className="rounded-full border border-line px-3 py-1 text-sm">
                {t(`portal.statusLabels.${projectQuery.data.status}`, {
                  defaultValue: projectQuery.data.status,
                })}
              </span>
              <span className="text-sm text-muted-foreground">
                {t('portal.progress')}: {progress}%
              </span>
            </div>
            <div
              className="mt-3 h-2 overflow-hidden rounded-full bg-background"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
              aria-label={t('portal.progress')}
            >
              <div
                className="h-full rounded-full bg-accent transition-[width]"
                style={{ width: `${progress}%` }}
              />
            </div>
          </header>

          <ProjectPreviewPanel projectId={projectQuery.data.id} project={projectQuery.data} />

          <section className="mt-7" aria-labelledby="portal-milestones-heading">
            <h2 id="portal-milestones-heading" className="text-xl font-semibold">
              {t('portal.milestones')}
            </h2>
            <ContentState
              loading={milestonesQuery.isPending}
              error={milestonesQuery.isError}
              empty={false}
            />
            {milestones.length === 0 && !milestonesQuery.isPending && !milestonesQuery.isError ? (
              <p className="mt-3 rounded-card border border-line bg-card p-4 text-sm text-muted-foreground">
                {t('portal.noMilestones')}
              </p>
            ) : null}
            {milestones.length > 0 ? (
              <ol className="mt-4 space-y-3">
                {milestones.map((milestone) => (
                  <li key={milestone.id} className="flex gap-3 rounded-card border border-line bg-card p-4">
                    <span
                      aria-hidden="true"
                      className={`mt-1 size-3 shrink-0 rounded-full ${milestone.completed_at ? 'bg-accent' : 'border border-line-strong'}`}
                    />
                    <div className="min-w-0">
                      <p className="font-medium">{milestone.title}</p>
                      {milestone.description ? (
                        <p className="mt-1 text-sm text-muted-foreground">{milestone.description}</p>
                      ) : null}
                      {milestone.due_at ? (
                        <time className="mt-2 block text-xs text-muted-foreground">
                          {dateFormatter.format(new Date(milestone.due_at))}
                        </time>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ol>
            ) : null}
          </section>

          <section className="mt-8" aria-labelledby="portal-files-heading">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="portal-files-heading" className="text-xl font-semibold">
                {t('portal.files')}
              </h2>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-button border border-line px-3 py-2 text-sm hover:bg-card focus-within:ring-2 focus-within:ring-ring">
                <Upload aria-hidden="true" className="size-4" />
                {uploadMutation.isPending ? t('portal.uploading') : t('portal.uploadFile')}
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.webp,.zip"
                  className="sr-only"
                  disabled={uploadMutation.isPending}
                  onChange={uploadFile}
                />
              </label>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">{t('portal.uploadHint')}</p>
            {fileError ? <p role="alert" className="mt-2 text-sm text-danger">{fileError}</p> : null}
            <ContentState
              loading={filesQuery.isPending}
              error={filesQuery.isError}
              empty={false}
            />
            {filesQuery.data?.length === 0 && !filesQuery.isPending && !filesQuery.isError ? (
              <p className="mt-3 rounded-card border border-line bg-card p-4 text-sm text-muted-foreground">
                {t('portal.noFiles')}
              </p>
            ) : null}
            {filesQuery.data && filesQuery.data.length > 0 ? (
              <ul className="mt-4 space-y-2">
                {filesQuery.data.map((file) => (
                  <li key={file.id} className="flex items-center justify-between gap-3 rounded-card border border-line bg-card p-3">
                    <span className="min-w-0 truncate text-sm">{file.file_name}</span>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => void downloadFile(file.storage_path, file.file_name)}
                    >
                      <Download aria-hidden="true" className="size-4" />
                      {t('portal.download')}
                    </Button>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>

          <section className="mt-8" aria-labelledby="portal-messages-heading">
            <h2 id="portal-messages-heading" className="text-xl font-semibold">
              {t('portal.messages')}
            </h2>
            <ContentState
              loading={messagesQuery.isPending}
              error={messagesQuery.isError}
              empty={false}
            />
            {messagesQuery.data?.length === 0 && !messagesQuery.isPending && !messagesQuery.isError ? (
              <p className="mt-3 rounded-card border border-line bg-card p-4 text-sm text-muted-foreground">
                {t('portal.noMessages')}
              </p>
            ) : null}
            {messagesQuery.data && messagesQuery.data.length > 0 ? (
              <ul className="mt-4 space-y-3">
                {messagesQuery.data.map((item) => (
                  <li key={item.id} className={`max-w-3xl rounded-card border border-line p-4 ${item.sender_id === user?.id ? 'ms-auto bg-accent/5' : 'bg-card'}`}>
                    <p dir="auto" className="whitespace-pre-wrap text-sm">{item.body}</p>
                    <time className="mt-2 block text-xs text-muted-foreground">
                      {dateFormatter.format(new Date(item.created_at))}
                    </time>
                  </li>
                ))}
              </ul>
            ) : null}
            {actionError ? (
              <p role="alert" className="mt-3 text-sm text-danger">{actionError}</p>
            ) : null}
            <form className="mt-4 rounded-card border border-line bg-card p-4" onSubmit={sendMessage}>
              <label htmlFor="portal-message" className="sr-only">
                {t('portal.messagePlaceholder')}
              </label>
              <textarea
                id="portal-message"
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                maxLength={5000}
                rows={4}
                dir="auto"
                placeholder={t('portal.messagePlaceholder')}
                className="w-full resize-y rounded-button border border-line bg-background p-3 text-sm"
              />
              <div className="mt-3 flex justify-end">
                <Button type="submit" disabled={messageMutation.isPending}>
                  <Send aria-hidden="true" className="size-4" />
                  {messageMutation.isPending ? t('portal.sendingMessage') : t('portal.sendMessage')}
                </Button>
              </div>
            </form>
          </section>
        </>
      ) : null}
    </PortalFrame>
  )
}
