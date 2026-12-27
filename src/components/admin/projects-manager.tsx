import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Download, FolderKanban, Plus, Search, Upload } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import {
  AdminBadge,
  AdminField,
  AdminQueryState,
  adminInputClass,
  adminTextareaClass,
} from '@/components/admin/admin-ui'
import { formatDate as formatWesternDate } from '@/lib/format'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/use-auth'
import {
  createAdminMilestone,
  createAdminNotification,
  createAdminProject,
  fetchAdminClients,
  fetchAdminProjects,
  updateAdminMilestone,
  updateAdminProjectDetails,
  updateAdminProjectStatus,
} from '@/lib/supabase/admin'
import { getAllowedUploadExtension, getSafeUploadName } from '@/lib/file-validation'
import { supabase } from '@/lib/supabase/client'
import { fetchProjectFiles, fetchProjectMilestones } from '@/lib/supabase/projects'
import type { ProjectRow, ProjectStatus } from '@/lib/supabase/database.types'

const PROJECT_STATUSES = ['planning', 'in_progress', 'review', 'completed', 'on_hold'] as const
const FILE_LIMIT = 10 * 1024 * 1024

function formatDate(value: string, locale: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return formatWesternDate(date, locale)
}

export function ProjectsManager({
  focusId,
  action,
}: {
  focusId?: string
  action?: string
}) {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const locale = i18n.resolvedLanguage === 'ar' ? 'ar' : 'en'
  const [selectedProjectId, setSelectedProjectId] = useState(focusId ?? '')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | ProjectStatus>('all')
  const milestoneFormRef = useRef<HTMLFormElement>(null)
  const notificationFormRef = useRef<HTMLFormElement>(null)
  const createRef = useRef<HTMLFormElement>(null)
  const detailsRef = useRef<HTMLFormElement>(null)

  useEffect(() => {
    if (focusId) setSelectedProjectId(focusId)
  }, [focusId])

  useEffect(() => {
    if (action === 'new') createRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    if (action === 'update') detailsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [action, focusId])

  const projectsQuery = useQuery({ queryKey: ['admin-projects'], queryFn: fetchAdminProjects })
  const clientsQuery = useQuery({ queryKey: ['admin-clients'], queryFn: fetchAdminClients })

  const projects = useMemo(() => projectsQuery.data ?? [], [projectsQuery.data])
  const activeProjectId = projects.some((project) => project.id === selectedProjectId)
    ? selectedProjectId
    : projects[0]?.id ?? ''
  const activeProject = projects.find((project) => project.id === activeProjectId)

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return projects.filter((project) => {
      if (statusFilter !== 'all' && project.status !== statusFilter) return false
      if (!term) return true
      const client = clientsQuery.data?.find((item) => item.id === project.client_id)
      return project.title.toLowerCase().includes(term) ||
        (client?.full_name ?? '').toLowerCase().includes(term) ||
        (client?.email ?? '').toLowerCase().includes(term)
    })
  }, [clientsQuery.data, projects, search, statusFilter])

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
      createRef.current?.reset()
      await queryClient.invalidateQueries({ queryKey: ['admin-projects'] })
      toast.success(t('adminApp.projects.progressSaved'))
    },
    onError: () => toast.error(t('adminApp.actionError')),
  })

  const statusMutation = useMutation({
    mutationFn: (values: { id: string; status: ProjectStatus }) =>
      updateAdminProjectStatus(values.id, values.status),
    onMutate: async (values) => {
      await queryClient.cancelQueries({ queryKey: ['admin-projects'] })
      const previous = queryClient.getQueryData<ProjectRow[]>(['admin-projects'])
      queryClient.setQueryData<ProjectRow[]>(['admin-projects'], (old) =>
        (old ?? []).map((project) =>
          project.id === values.id ? { ...project, status: values.status } : project,
        ),
      )
      return { previous }
    },
    onError: (_error, _values, context) => {
      if (context?.previous) queryClient.setQueryData(['admin-projects'], context.previous)
      toast.error(t('adminApp.actionError'))
    },
    onSuccess: () => toast.success(t('adminApp.projects.statusUpdated')),
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin-projects'] })
      await queryClient.invalidateQueries({ queryKey: ['admin-nav-counts'] })
    },
  })

  const projectDetailsMutation = useMutation({
    mutationFn: updateAdminProjectDetails,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin-projects'] })
      toast.success(t('adminApp.projects.progressSaved'))
    },
    onError: () => toast.error(t('adminApp.actionError')),
  })

  const milestoneMutation = useMutation({
    mutationFn: createAdminMilestone,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin-project-milestones', activeProjectId] })
      milestoneFormRef.current?.reset()
      toast.success(t('adminApp.projects.progressSaved'))
    },
    onError: () => toast.error(t('adminApp.actionError')),
  })

  const milestoneStatusMutation = useMutation({
    mutationFn: (values: { id: string; completed: boolean }) =>
      updateAdminMilestone(values.id, values.completed),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin-project-milestones', activeProjectId] })
      toast.success(t('adminApp.projects.progressSaved'))
    },
    onError: () => toast.error(t('adminApp.actionError')),
  })

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const project = activeProject
      if (!user || !project) throw new Error(t('adminApp.actionError'))
      if (file.size > FILE_LIMIT) throw new Error(t('adminApp.projects.fileTooLarge'))
      const extension = getAllowedUploadExtension(file)
      if (!extension) throw new Error(t('adminApp.projects.fileTypeError'))
      const fileName = getSafeUploadName(file, extension)
      const storagePath = `${project.client_id}/${project.id}/${crypto.randomUUID()}.${extension}`
      const { error: uploadError } = await supabase.storage
        .from('project-files')
        .upload(storagePath, file, { contentType: file.type, upsert: false })
      if (uploadError) throw uploadError
      const { error: insertError } = await supabase.from('project_files').insert({
        project_id: project.id,
        user_id: project.client_id,
        storage_path: storagePath,
        file_name: fileName,
      })
      if (insertError) {
        const { error: cleanupError } = await supabase.storage.from('project-files').remove([storagePath])
        if (cleanupError) {
          console.error('Failed to remove project upload after metadata error:', cleanupError.message)
          throw new Error(t('adminApp.actionError'))
        }
        throw insertError
      }
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin-project-files', activeProjectId] })
      toast.success(t('adminApp.projects.uploadSuccess'))
    },
    onError: (error) => {
      const message = error instanceof Error ? error.message : ''
      const safeMessage = [t('adminApp.projects.fileTooLarge'), t('adminApp.projects.fileTypeError')].includes(message)
        ? message
        : t('adminApp.projects.uploadFailed')
      toast.error(safeMessage)
    },
  })

  const notificationMutation = useMutation({
    mutationFn: (values: { user_id: string; title: string; body: string; link: string }) =>
      createAdminNotification(values),
    onSuccess: async () => {
      if (activeProject) {
        await queryClient.invalidateQueries({ queryKey: ['notifications', activeProject.client_id] })
      }
      notificationFormRef.current?.reset()
      toast.success(t('adminApp.projects.updateSent'))
    },
    onError: () => toast.error(t('adminApp.actionError')),
  })

  function createProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const progress = Number(formData.get('progress') ?? 0)
    createProjectMutation.mutate({
      client_id: String(formData.get('client_id') ?? ''),
      title: String(formData.get('title') ?? '').trim(),
      description: String(formData.get('description') ?? '').trim(),
      progress: Number.isFinite(progress) ? progress : 0,
    })
  }

  function updateProjectDetails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!activeProject) return
    const formData = new FormData(event.currentTarget)
    const progress = Number(formData.get('progress') ?? 0)
    projectDetailsMutation.mutate({
      id: activeProject.id,
      title: String(formData.get('title') ?? '').trim(),
      description: String(formData.get('description') ?? '').trim(),
      progress: Number.isFinite(progress) ? progress : 0,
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
    try {
      const { data, error } = await supabase.storage.from('project-files').createSignedUrl(path, 60)
      if (error) {
        toast.error(t('adminApp.actionError'))
        return
      }
      const anchor = document.createElement('a')
      anchor.href = data.signedUrl
      anchor.target = '_blank'
      anchor.rel = 'noreferrer'
      anchor.download = fileName
      anchor.click()
    } catch {
      toast.error(t('adminApp.actionError'))
    }
  }

  function clientLabel(clientId: string): string {
    const client = clientsQuery.data?.find((item) => item.id === clientId)
    return client?.full_name || client?.email || clientId
  }

  const milestones = milestonesQuery.data ?? []
  const completedMilestones = milestones.filter((milestone) => milestone.completed_at).length
  const files = filesQuery.data ?? []

  return (
    <div className="space-y-5">
      <header>
        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t('adminApp.projects.title')}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t('adminApp.projects.subtitle')}</p>
      </header>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(20rem,0.75fr)]">
        <div className="space-y-3">
          <div className="flex flex-col gap-2 rounded-card border border-line bg-card p-3 sm:flex-row">
            <label className="relative min-w-0 flex-1">
              <span className="sr-only">{t('adminApp.projects.searchPlaceholder')}</span>
              <Search aria-hidden="true" className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={t('adminApp.projects.searchPlaceholder')}
                className={`${adminInputClass} ps-9`}
              />
            </label>
            <label className="sm:w-44">
              <span className="sr-only">{t('adminApp.status')}</span>
              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value as 'all' | ProjectStatus)}
                className={adminInputClass}
              >
                <option value="all">{t('adminApp.projects.allStatuses')}</option>
                {PROJECT_STATUSES.map((status) => (
                  <option key={status} value={status}>{t(`adminApp.projectStatuses.${status}`)}</option>
                ))}
              </select>
            </label>
          </div>

          <AdminQueryState
            loading={projectsQuery.isPending}
            error={projectsQuery.isError}
            empty={filtered.length === 0}
            onRetry={() => void projectsQuery.refetch()}
            emptyTitle={projects.length === 0 ? t('adminApp.projects.emptyTitle') : t('adminApp.projects.notFound')}
            emptyHint={projects.length === 0 ? t('adminApp.projects.emptyHint') : undefined}
          >
            <ul className="space-y-3">
              {filtered.map((project) => (
                <li key={project.id}>
                  <article
                    className={`rounded-card border p-4 transition-colors ${activeProjectId === project.id ? 'border-ring/60 bg-card' : 'border-line bg-card'}`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedProjectId(project.id)}
                      className="block min-h-11 w-full text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <span className="flex flex-wrap items-start justify-between gap-2">
                        <span className="min-w-0">
                          <span className="block truncate font-semibold">{project.title}</span>
                          <span className="mt-1 block text-xs text-muted-foreground">{clientLabel(project.client_id)}</span>
                        </span>
                        <AdminBadge tone={project.status === 'completed' ? 'success' : 'cyan'}>
                          {t(`adminApp.projectStatuses.${project.status}`)}
                        </AdminBadge>
                      </span>
                    </button>
                    <div className="mt-3 flex flex-wrap items-center gap-3">
                      <div className="min-w-32 flex-1">
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                          <span>{t('adminApp.projects.progressLabel')}</span>
                          <span>{project.progress}%</span>
                        </div>
                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-background">
                          <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, Math.max(0, project.progress))}%` }} />
                        </div>
                      </div>
                      <label className="min-w-36 flex-1">
                        <span className="sr-only">{t('adminApp.status')}</span>
                        <select
                          value={project.status}
                          onChange={(event) => {
                            const status = PROJECT_STATUSES.find((item) => item === event.target.value)
                            if (status) statusMutation.mutate({ id: project.id, status })
                          }}
                          className={`${adminInputClass} min-h-10`}
                        >
                          {PROJECT_STATUSES.map((status) => (
                            <option key={status} value={status}>{t(`adminApp.projectStatuses.${status}`)}</option>
                          ))}
                        </select>
                      </label>
                    </div>
                    <p className="mt-2 text-[11px] text-muted-foreground">
                      {t('adminApp.projects.updated', { time: formatDate(project.updated_at, locale) })}
                    </p>
                  </article>
                </li>
              ))}
            </ul>
          </AdminQueryState>
        </div>

        <form
          ref={createRef}
          className="h-fit scroll-mt-24 space-y-3 rounded-card border border-line bg-card p-4"
          onSubmit={createProject}
        >
          <h3 className="text-lg font-semibold">{t('adminApp.projects.createTitle')}</h3>
          <p className="text-xs text-muted-foreground">{t('adminApp.projects.createHint')}</p>
          {!clientsQuery.isPending && (clientsQuery.data?.length ?? 0) === 0 ? (
            <p className="rounded-button border border-line bg-background p-3 text-sm text-muted-foreground">
              {t('adminApp.projects.noClients')}
            </p>
          ) : null}
          <AdminField label={t('adminApp.projects.selectClient')}>
            <select name="client_id" required defaultValue="" className={adminInputClass}>
              <option value="" disabled>{t('adminApp.projects.selectClient')}</option>
              {(clientsQuery.data ?? []).map((client) => (
                <option key={client.id} value={client.id}>
                  {client.full_name || client.email || client.id}
                </option>
              ))}
            </select>
          </AdminField>
          <AdminField label={t('adminApp.projects.titleLabel')}>
            <input name="title" required maxLength={200} className={adminInputClass} />
          </AdminField>
          <AdminField label={t('adminApp.projects.descriptionLabel')}>
            <textarea name="description" rows={3} maxLength={3000} className={adminTextareaClass} />
          </AdminField>
          <AdminField label={t('adminApp.projects.progressLabel')}>
            <input name="progress" type="number" min={0} max={100} defaultValue={0} className={adminInputClass} />
          </AdminField>
          <Button type="submit" className="min-h-11 w-full" disabled={createProjectMutation.isPending || !(clientsQuery.data?.length)}>
            <Plus aria-hidden="true" className="size-4" />
            {createProjectMutation.isPending ? t('adminApp.saving') : t('adminApp.projects.create')}
          </Button>
        </form>
      </div>

      {activeProject ? (
        <section className="grid gap-5 xl:grid-cols-2" aria-label={t('adminApp.projects.details')}>
          <form
            key={activeProject.id}
            ref={detailsRef}
            className="scroll-mt-24 space-y-3 rounded-card border border-line bg-card p-4 xl:col-span-2"
            onSubmit={updateProjectDetails}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-lg font-semibold">
                <FolderKanban aria-hidden="true" className="size-4" />
                {t('adminApp.projects.details')}
              </h3>
              <AdminBadge tone={activeProject.status === 'completed' ? 'success' : 'cyan'}>
                {t(`adminApp.projectStatuses.${activeProject.status}`)}
              </AdminBadge>
            </div>
            <p className="text-xs text-muted-foreground">
              {t('adminApp.projects.clientLabel')}: {clientLabel(activeProject.client_id)}
            </p>
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_10rem]">
              <AdminField label={t('adminApp.projects.titleLabel')}>
                <input name="title" defaultValue={activeProject.title} required maxLength={200} className={adminInputClass} />
              </AdminField>
              <AdminField label={t('adminApp.projects.progressLabel')}>
                <input
                  name="progress"
                  type="number"
                  min={0}
                  max={100}
                  defaultValue={activeProject.progress}
                  className={adminInputClass}
                />
              </AdminField>
            </div>
            <AdminField label={t('adminApp.projects.descriptionLabel')}>
              <textarea
                name="description"
                defaultValue={activeProject.description}
                maxLength={3000}
                rows={3}
                className={adminTextareaClass}
              />
            </AdminField>
            <Button type="submit" size="sm" className="min-h-11" disabled={projectDetailsMutation.isPending}>
              {projectDetailsMutation.isPending ? t('adminApp.saving') : t('adminApp.projects.saveDetails')}
            </Button>
          </form>

          <div className="rounded-card border border-line bg-card p-4">
            <h3 className="text-lg font-semibold">{t('adminApp.projects.milestones')}</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              {t('adminApp.projects.milestonesCount', { done: completedMilestones, total: milestones.length })}
            </p>
            <AdminQueryState
              loading={milestonesQuery.isPending}
              error={milestonesQuery.isError}
              empty={false}
              onRetry={() => void milestonesQuery.refetch()}
            >
              <>
                {milestones.length === 0 ? (
                  <p className="mt-3 text-sm text-muted-foreground">{t('adminApp.projects.milestonesEmpty')}</p>
                ) : (
                  <ul className="mt-3 space-y-2">
                    {milestones.map((milestone) => (
                      <li key={milestone.id} className="flex items-center justify-between gap-3 rounded-button border border-line bg-background p-3">
                        <div className="min-w-0">
                          <p className={`text-sm font-medium ${milestone.completed_at ? 'line-through text-muted-foreground' : ''}`}>
                            {milestone.title}
                          </p>
                          {milestone.description ? (
                            <p className="mt-0.5 text-xs text-muted-foreground">{milestone.description}</p>
                          ) : null}
                          {milestone.due_at ? (
                            <time className="text-xs text-muted-foreground"> · {formatDate(milestone.due_at, locale)}</time>
                          ) : null}
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          className="min-h-10 shrink-0"
                          disabled={milestoneStatusMutation.isPending}
                          onClick={() => milestoneStatusMutation.mutate({ id: milestone.id, completed: !milestone.completed_at })}
                        >
                          {milestone.completed_at ? t('adminApp.projects.reopen') : t('adminApp.projects.markComplete')}
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            </AdminQueryState>
            <form ref={milestoneFormRef} className="mt-4 space-y-3 border-t border-line pt-4" onSubmit={createMilestone}>
              <h4 className="font-medium">{t('adminApp.projects.addMilestone')}</h4>
              <input name="title" required maxLength={200} placeholder={t('adminApp.projects.milestoneTitle')} className={adminInputClass} />
              <textarea name="description" rows={2} maxLength={2000} placeholder={t('adminApp.projects.milestoneDescription')} className={adminTextareaClass} />
              <div className="grid gap-3 sm:grid-cols-2">
                <AdminField label={t('adminApp.projects.dueDate')}>
                  <input name="due_at" type="datetime-local" className={adminInputClass} />
                </AdminField>
                <AdminField label={t('adminApp.projects.sortOrder')}>
                  <input name="sort_order" type="number" defaultValue={milestones.length} className={adminInputClass} />
                </AdminField>
              </div>
              <Button type="submit" size="sm" className="min-h-11" disabled={milestoneMutation.isPending}>
                <Plus aria-hidden="true" className="size-4" />
                {t('adminApp.projects.addMilestone')}
              </Button>
            </form>
          </div>

          <div className="rounded-card border border-line bg-card p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-lg font-semibold">{t('adminApp.projects.files')}</h3>
              <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-button border border-line px-3 text-sm focus-within:ring-2 focus-within:ring-ring">
                <Upload aria-hidden="true" className="size-4" />
                {uploadMutation.isPending ? t('adminApp.saving') : t('adminApp.projects.uploadFile')}
                <input type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,.zip" className="sr-only" disabled={uploadMutation.isPending} onChange={chooseFile} />
              </label>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">{t('adminApp.projects.fileHint')}</p>
            <AdminQueryState
              loading={filesQuery.isPending}
              error={filesQuery.isError}
              empty={false}
              onRetry={() => void filesQuery.refetch()}
            >
              <>
                {files.length === 0 ? (
                  <p className="mt-3 text-sm text-muted-foreground">{t('adminApp.projects.filesEmpty')}</p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {files.map((file) => (
                      <li key={file.id} className="flex items-center justify-between gap-3 rounded-button border border-line bg-background p-3">
                        <span className="min-w-0 truncate text-sm">{file.file_name}</span>
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          className="min-h-10 shrink-0"
                          onClick={() => void downloadFile(file.storage_path, file.file_name)}
                        >
                          <Download aria-hidden="true" className="size-4" />
                          {t('adminApp.projects.openFile')}
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            </AdminQueryState>
          </div>

          <form ref={notificationFormRef} className="rounded-card border border-line bg-card p-4 xl:col-span-2" onSubmit={createNotification}>
            <h3 className="text-lg font-semibold">{t('adminApp.projects.notifyClient')}</h3>
            <p className="mt-1 text-xs text-muted-foreground">{t('adminApp.projects.notifyHint')}</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <AdminField label={t('adminApp.projects.notificationTitle')}>
                <input name="title" required maxLength={200} className={adminInputClass} />
              </AdminField>
              <AdminField label={t('adminApp.projects.notificationBody')}>
                <input name="body" maxLength={1000} className={adminInputClass} />
              </AdminField>
            </div>
            <Button type="submit" className="mt-3 min-h-11" size="sm" disabled={notificationMutation.isPending}>
              {notificationMutation.isPending ? t('adminApp.saving') : t('adminApp.projects.sendUpdate')}
            </Button>
          </form>
        </section>
      ) : null}
    </div>
  )
}
