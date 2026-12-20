import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Download, Plus, Upload } from 'lucide-react'
import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'
import { toast } from 'sonner'

import { ContentState } from '@/components/content/content-state'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/use-auth'
import {
  createAdminNotification,
  createAdminMilestone,
  createAdminProject,
  fetchAdminClients,
  fetchAdminProjects,
  updateAdminMilestone,
  updateAdminProjectDetails,
  updateAdminProjectStatus,
} from '@/lib/supabase/admin'
import { fetchProjectFiles, fetchProjectMilestones } from '@/lib/supabase/projects'
import { getAllowedUploadExtension, getSafeUploadName } from '@/lib/file-validation'
import { supabase } from '@/lib/supabase/client'
import type { ProjectStatus } from '@/lib/supabase/database.types'

const PROJECT_STATUSES = ['planning', 'in_progress', 'review', 'completed', 'on_hold'] as const
const FILE_LIMIT = 10 * 1024 * 1024

export function ProjectsManager() {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const [selectedProjectId, setSelectedProjectId] = useState('')
  const [actionError, setActionError] = useState('')
  const milestoneFormRef = useRef<HTMLFormElement>(null)
  const notificationFormRef = useRef<HTMLFormElement>(null)
  const projectsQuery = useQuery({
    queryKey: ['admin-projects'],
    queryFn: fetchAdminProjects,
  })
  const clientsQuery = useQuery({
    queryKey: ['admin-clients'],
    queryFn: fetchAdminClients,
  })
  const activeProjectId = projectsQuery.data?.some((project) => project.id === selectedProjectId)
    ? selectedProjectId
    : projectsQuery.data?.[0]?.id ?? ''
  const milestonesQuery = useQuery({
    queryKey: ['admin-project-milestones', activeProjectId],
    queryFn: () => fetchProjectMilestones(activeProjectId),
    enabled: Boolean(activeProjectId),
  })
  const filesQuery = useQuery({
    queryKey: ['admin-project-files', activeProjectId],
    queryFn: () => fetchProjectFiles(activeProjectId),
    enabled: Boolean(activeProjectId),
  })
  const createProjectMutation = useMutation({
    mutationFn: createAdminProject,
    onSuccess: async (id) => {
      setSelectedProjectId(id)
      setActionError('')
      await queryClient.invalidateQueries({ queryKey: ['admin-projects'] })
      toast.success(t('admin.saved'))
    },
    onError: () => {
      setActionError(t('admin.actionError'))
      toast.error(t('admin.actionError'))
    },
  })
  const statusMutation = useMutation({
    mutationFn: (values: { id: string; status: ProjectStatus }) =>
      updateAdminProjectStatus(values.id, values.status),
    onSuccess: async () => {
      setActionError('')
      await queryClient.invalidateQueries({ queryKey: ['admin-projects'] })
      toast.success(t('admin.saved'))
    },
    onError: () => {
      setActionError(t('admin.actionError'))
      toast.error(t('admin.actionError'))
    },
  })
  const projectDetailsMutation = useMutation({
    mutationFn: updateAdminProjectDetails,
    onSuccess: async () => {
      setActionError('')
      await queryClient.invalidateQueries({ queryKey: ['admin-projects'] })
      toast.success(t('admin.saved'))
    },
    onError: () => {
      setActionError(t('admin.actionError'))
      toast.error(t('admin.actionError'))
    },
  })
  const milestoneMutation = useMutation({
    mutationFn: createAdminMilestone,
    onSuccess: async () => {
      setActionError('')
      await queryClient.invalidateQueries({
        queryKey: ['admin-project-milestones', activeProjectId],
      })
      milestoneFormRef.current?.reset()
      toast.success(t('admin.saved'))
    },
    onError: () => {
      setActionError(t('admin.actionError'))
      toast.error(t('admin.actionError'))
    },
  })
  const milestoneStatusMutation = useMutation({
    mutationFn: (values: { id: string; completed: boolean }) =>
      updateAdminMilestone(values.id, values.completed),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ['admin-project-milestones', activeProjectId],
      })
      toast.success(t('admin.saved'))
    },
    onError: () => {
      setActionError(t('admin.actionError'))
      toast.error(t('admin.actionError'))
    },
  })
  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const project = projectsQuery.data?.find((item) => item.id === activeProjectId)
      if (!user || !project) {
        throw new Error(t('admin.actionError'))
      }
      if (file.size > FILE_LIMIT) {
        throw new Error(t('admin.fileTooLarge'))
      }
      const extension = getAllowedUploadExtension(file)
      if (!extension) {
        throw new Error(t('admin.fileTypeError'))
      }
      const fileName = getSafeUploadName(file, extension)
      const storagePath = `${project.client_id}/${project.id}/${crypto.randomUUID()}.${extension}`
      const { error: uploadError } = await supabase.storage
        .from('project-files')
        .upload(storagePath, file, {
          contentType: file.type,
          upsert: false,
        })
      if (uploadError) {
        throw uploadError
      }
      const { error: insertError } = await supabase.from('project_files').insert({
        project_id: project.id,
        user_id: project.client_id,
        storage_path: storagePath,
        file_name: fileName,
      })
      if (insertError) {
        const { error: cleanupError } = await supabase.storage
          .from('project-files')
          .remove([storagePath])
        if (cleanupError) {
          console.error('Failed to remove project upload after metadata error:', cleanupError.message)
          throw new Error(t('admin.actionError'))
        }
        throw insertError
      }
    },
    onSuccess: async () => {
      setActionError('')
      await queryClient.invalidateQueries({
        queryKey: ['admin-project-files', activeProjectId],
      })
      toast.success(t('notifications.uploaded'))
    },
    onError: (error) => {
      const message = error instanceof Error ? error.message : ''
      const safeMessage = [t('admin.fileTooLarge'), t('admin.fileTypeError')].includes(message)
        ? message
        : t('admin.actionError')
      setActionError(safeMessage)
      toast.error(safeMessage)
    },
  })

  const activeProject = projectsQuery.data?.find((project) => project.id === activeProjectId)
  const notificationMutation = useMutation({
    mutationFn: (values: { user_id: string; title: string; body: string; link: string }) =>
      createAdminNotification(values),
    onSuccess: async () => {
      setActionError('')
      if (activeProject) {
        await queryClient.invalidateQueries({
          queryKey: ['notifications', activeProject.client_id],
        })
      }
      notificationFormRef.current?.reset()
      toast.success(t('admin.saved'))
    },
    onError: () => {
      setActionError(t('admin.actionError'))
      toast.error(t('admin.actionError'))
    },
  })
  const dateFormatter = new Intl.DateTimeFormat(i18n.resolvedLanguage, {
    dateStyle: 'medium',
  })

  function createProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    createProjectMutation.mutate({
      client_id: String(formData.get('client_id') ?? ''),
      title: String(formData.get('title') ?? '').trim(),
      description: String(formData.get('description') ?? '').trim(),
    })
  }

  function updateProjectDetails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!activeProject) return
    const formData = new FormData(event.currentTarget)
    projectDetailsMutation.mutate({
      id: activeProject.id,
      title: String(formData.get('title') ?? '').trim(),
      description: String(formData.get('description') ?? '').trim(),
    })
  }

  function createMilestone(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!activeProjectId) return
    const formData = new FormData(event.currentTarget)
    const date = String(formData.get('due_at') ?? '')
    milestoneMutation.mutate({
      project_id: activeProjectId,
      title: String(formData.get('title') ?? '').trim(),
      description: String(formData.get('description') ?? '').trim(),
      due_at: date ? new Date(date).toISOString() : null,
      sort_order: Number(formData.get('sort_order') ?? 0),
    })
  }

  function createNotification(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!activeProject) return
    const formData = new FormData(event.currentTarget)
    notificationMutation.mutate({
      user_id: activeProject.client_id,
      title: String(formData.get('title') ?? '').trim(),
      body: String(formData.get('body') ?? '').trim(),
      link: `/portal/projects/${activeProject.id}`,
    })
  }

  function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (file) uploadMutation.mutate(file)
  }

  async function downloadFile(path: string, fileName: string) {
    setActionError('')
    try {
      const { data, error } = await supabase.storage
        .from('project-files')
        .createSignedUrl(path, 60)
      if (error) {
        setActionError(error.message)
        return
      }
      const anchor = document.createElement('a')
      anchor.href = data.signedUrl
      anchor.target = '_blank'
      anchor.rel = 'noreferrer'
      anchor.download = fileName
      anchor.click()
    } catch {
      setActionError(t('admin.actionError'))
    }
  }

  return (
    <section>
      <h1 className="text-2xl font-semibold">{t('admin.projects')}</h1>
      <div className="mt-4 grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(20rem,0.8fr)]">
        <div className="space-y-3">
          <ContentState loading={projectsQuery.isPending} error={projectsQuery.isError} empty={false} />
          {projectsQuery.data?.length === 0 && !projectsQuery.isPending && !projectsQuery.isError ? (
            <p className="rounded-card border border-line bg-card p-4 text-sm text-muted-foreground">{t('admin.empty')}</p>
          ) : null}
          {projectsQuery.data?.map((project) => (
            <article
              key={project.id}
              className={`rounded-card border p-4 ${activeProjectId === project.id ? 'border-glow/60 bg-card' : 'border-line bg-card'}`}
            >
              <button
                type="button"
                onClick={() => setSelectedProjectId(project.id)}
                className="w-full text-start"
              >
                <h2 className="font-semibold">{project.title}</h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  {clientsQuery.data?.find((client) => client.id === project.client_id)?.email ?? project.client_id}
                </p>
              </button>
              <label className="mt-3 block text-xs text-muted-foreground">
                {t('admin.projectStatus')}
                <select
                  value={project.status}
                  onChange={(event) => {
                    const status = z.enum(PROJECT_STATUSES).safeParse(event.target.value)
                    if (status.success) {
                      statusMutation.mutate({ id: project.id, status: status.data })
                    } else {
                      setActionError(t('admin.actionError'))
                    }
                  }}
                  className="mt-1 h-9 w-full rounded-button border border-line bg-background px-2 text-sm text-foreground"
                >
                  {PROJECT_STATUSES.map((status) => (
                    <option key={status} value={status}>{t(`admin.${status}`)}</option>
                  ))}
                </select>
              </label>
            </article>
          ))}
        </div>

        <form className="h-fit space-y-3 rounded-card border border-line bg-card p-4" onSubmit={createProject}>
          <h2 className="text-lg font-semibold">{t('admin.createProject')}</h2>
          <label className="block text-sm font-medium">
            {t('admin.assignClient')}
            <select
              name="client_id"
              required
              defaultValue=""
              className="mt-1 h-10 w-full rounded-button border border-line bg-background px-3 text-sm"
            >
              <option value="" disabled>{t('admin.assignClient')}</option>
              {clientsQuery.data?.map((client) => (
                <option key={client.id} value={client.id}>
                  {client.full_name || client.email || client.id}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-medium">
            {t('admin.projectTitle')}
            <input name="title" required maxLength={200} className="mt-1 h-10 w-full rounded-button border border-line bg-background px-3 text-sm" />
          </label>
          <label className="block text-sm font-medium">
            {t('admin.description')}
            <textarea name="description" rows={3} maxLength={3000} className="mt-1 w-full rounded-button border border-line bg-background p-3 text-sm" />
          </label>
          <Button type="submit" disabled={createProjectMutation.isPending || !clientsQuery.data?.length}>
            {createProjectMutation.isPending ? t('admin.saving') : t('admin.createProject')}
          </Button>
        </form>
      </div>

      {activeProject ? (
        <section className="mt-7 grid gap-5 xl:grid-cols-2" aria-label={t('admin.projects')}>
          <form
            key={activeProject.id}
            className="space-y-3 rounded-card border border-line bg-card p-4 xl:col-span-2"
            onSubmit={updateProjectDetails}
          >
            <h2 className="text-lg font-semibold">{t('admin.editProject')}</h2>
            <label className="block text-sm font-medium">
              {t('admin.projectTitle')}
              <input name="title" defaultValue={activeProject.title} required maxLength={200} className="mt-1 h-10 w-full rounded-button border border-line bg-background px-3 text-sm" />
            </label>
            <label className="block text-sm font-medium">
              {t('admin.description')}
              <textarea name="description" defaultValue={activeProject.description} maxLength={3000} rows={3} className="mt-1 w-full rounded-button border border-line bg-background p-3 text-sm" />
            </label>
            <Button type="submit" size="sm" disabled={projectDetailsMutation.isPending}>
              {projectDetailsMutation.isPending ? t('admin.saving') : t('admin.save')}
            </Button>
          </form>
          <div className="rounded-card border border-line bg-card p-4">
            <h2 className="text-lg font-semibold">{t('portal.milestones')}: {activeProject.title}</h2>
            <ContentState loading={milestonesQuery.isPending} error={milestonesQuery.isError} empty={false} />
            {milestonesQuery.data?.map((milestone) => (
              <div key={milestone.id} className="mt-3 flex items-center justify-between gap-3 rounded-button border border-line bg-background p-3">
                <div>
                  <p className="text-sm font-medium">{milestone.title}</p>
                  {milestone.due_at ? (
                    <time className="text-xs text-muted-foreground">
                      {dateFormatter.format(new Date(milestone.due_at))}
                    </time>
                  ) : null}
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={milestoneStatusMutation.isPending}
                  onClick={() => milestoneStatusMutation.mutate({
                    id: milestone.id,
                    completed: !milestone.completed_at,
                  })}
                >
                  {milestone.completed_at ? t('admin.reopenMilestone') : t('admin.completeMilestone')}
                </Button>
              </div>
            ))}
            {!milestonesQuery.isPending && !milestonesQuery.isError && milestonesQuery.data?.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">{t('admin.empty')}</p>
            ) : null}
            <form ref={milestoneFormRef} className="mt-4 space-y-3 border-t border-line pt-4" onSubmit={createMilestone}>
              <h3 className="font-medium">{t('admin.addMilestone')}</h3>
              <input name="title" required maxLength={200} placeholder={t('admin.milestoneTitle')} className="h-10 w-full rounded-button border border-line bg-background px-3 text-sm" />
              <textarea name="description" rows={2} maxLength={2000} placeholder={t('admin.milestoneDescription')} className="w-full rounded-button border border-line bg-background p-3 text-sm" />
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-sm">
                  {t('admin.dueDate')}
                  <input name="due_at" type="datetime-local" className="mt-1 h-10 w-full rounded-button border border-line bg-background px-2 text-sm" />
                </label>
                <label className="text-sm">
                  {t('admin.sortOrder')}
                  <input name="sort_order" type="number" defaultValue={milestonesQuery.data?.length ?? 0} className="mt-1 h-10 w-full rounded-button border border-line bg-background px-2 text-sm" />
                </label>
              </div>
              <Button type="submit" size="sm" disabled={milestoneMutation.isPending}>
                <Plus aria-hidden="true" className="size-4" />
                {t('admin.addMilestone')}
              </Button>
            </form>
          </div>

          <div className="rounded-card border border-line bg-card p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold">{t('admin.files')}</h2>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-button border border-line px-3 py-2 text-sm focus-within:ring-2 focus-within:ring-ring">
                <Upload aria-hidden="true" className="size-4" />
                {uploadMutation.isPending ? t('portal.uploading') : t('admin.uploadFile')}
                <input type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,.zip" className="sr-only" disabled={uploadMutation.isPending} onChange={chooseFile} />
              </label>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">{t('admin.fileHint')}</p>
            <ContentState loading={filesQuery.isPending} error={filesQuery.isError} empty={false} />
            {filesQuery.data?.map((file) => (
              <div key={file.id} className="mt-2 flex items-center justify-between gap-3 rounded-button border border-line bg-background p-3">
                <span className="truncate text-sm">{file.file_name}</span>
                <Button type="button" size="sm" variant="secondary" onClick={() => void downloadFile(file.storage_path, file.file_name)}>
                  <Download aria-hidden="true" className="size-4" />
                  {t('portal.download')}
                </Button>
              </div>
            ))}
            {!filesQuery.isPending && !filesQuery.isError && filesQuery.data?.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">{t('admin.empty')}</p>
            ) : null}
          </div>

          <form ref={notificationFormRef} className="rounded-card border border-line bg-card p-4 xl:col-span-2" onSubmit={createNotification}>
            <h2 className="text-lg font-semibold">{t('admin.notifyClient')}</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-medium">
                {t('admin.notificationTitle')}
                <input name="title" required maxLength={200} className="mt-1 h-10 w-full rounded-button border border-line bg-background px-3 text-sm" />
              </label>
              <label className="text-sm font-medium">
                {t('admin.notificationBody')}
                <input name="body" maxLength={1000} className="mt-1 h-10 w-full rounded-button border border-line bg-background px-3 text-sm" />
              </label>
            </div>
            <Button type="submit" className="mt-3" size="sm" disabled={notificationMutation.isPending}>
              {notificationMutation.isPending ? t('admin.saving') : t('admin.notifyClient')}
            </Button>
          </form>
        </section>
      ) : null}
      {actionError ? <p role="alert" className="mt-4 text-sm text-glow">{actionError}</p> : null}
    </section>
  )
}
