import { useQuery } from '@tanstack/react-query'

import { logServiceError } from '@/lib/errors'
import { getFunctionErrorInfo } from '@/lib/functions-error'
import { supabase } from '@/lib/supabase/client'
import type {
  PreviewAnalysis,
  PreviewFile,
  ProjectFileRow,
  ProjectPreviewVersionRow,
  ProjectRow,
} from '@/lib/supabase/database.types'

export interface PreviewQuota {
  remaining: number
  remainingToday: number
  hourlyRemaining: number
  dailyRemaining: number
  allowed?: boolean
}

export interface PublicPreview {
  id: string
  analysis: PreviewAnalysis
  files: PreviewFile[]
  changeSummary: string
  createdAt?: string
  expiresAt?: string
}

export interface PublicPreviewResponse extends PreviewQuota {
  preview: PublicPreview
}

export type PreviewLocale = 'ar' | 'en'

export interface PublicPreviewRequest {
  idea: string
  turnstileToken: string
  locale: PreviewLocale
  signal?: AbortSignal
}

async function invokeProjectBuilder<T>(
  body: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<T> {
  const { data, error } = await supabase.functions.invoke('project-builder', { body, signal })
  if (error) {
    if (!signal?.aborted) {
      const info = await getFunctionErrorInfo(error)
      await logServiceError('project-builder', info.serverCode ?? info.code, info.status)
    }
    throw error
  }
  return data as T
}

export async function fetchPreviewQuota(): Promise<PreviewQuota> {
  return invokeProjectBuilder<PreviewQuota>({ action: 'quota' })
}

export async function createPublicPreview({
  idea,
  turnstileToken,
  locale,
  signal,
}: PublicPreviewRequest): Promise<PublicPreviewResponse> {
  return invokeProjectBuilder<PublicPreviewResponse>(
    { action: 'preview', idea, turnstileToken, locale },
    signal,
  )
}

export interface BuilderRequest {
  action: 'generate' | 'revert' | 'approve' | 'reject'
  projectId?: string
  versionId?: string
  baseVersionId?: string
  idea?: string
  instruction?: string
  feedback?: string
  locale?: PreviewLocale
}

export interface BuilderResponse {
  project: ProjectRow
  version: ProjectPreviewVersionRow
  file?: ProjectFileRow
  alreadyApproved?: boolean
}

export async function fetchPreviewVersions(projectId: string): Promise<ProjectPreviewVersionRow[]> {
  const { data, error } = await supabase
    .from('project_preview_versions')
    .select('*')
    .eq('project_id', projectId)
    .order('version_number', { ascending: false })

  if (error) {
    throw error
  }
  return data ?? []
}

export async function runBuilderAction(body: BuilderRequest): Promise<BuilderResponse> {
  return invokeProjectBuilder<BuilderResponse>(body as unknown as Record<string, unknown>)
}

export function usePreviewVersions(projectId: string | undefined) {
  return useQuery({
    queryKey: ['preview-versions', projectId],
    queryFn: () => fetchPreviewVersions(projectId!),
    enabled: Boolean(projectId),
  })
}

export function getPreviewVersionFiles(
  version: { files: PreviewFile[] } | null | undefined,
) {
  const files = Array.isArray(version?.files) ? version.files : []
  return {
    html: files.find((file) => file.path === 'index.html')?.content ?? '',
    css: files.find((file) => file.path === 'styles.css')?.content ?? '',
    js: files.find((file) => file.path === 'app.js')?.content ?? '',
  }
}

export function findApprovedVersion(
  versions: ProjectPreviewVersionRow[],
  project: ProjectRow | null | undefined,
): ProjectPreviewVersionRow | null {
  if (project?.approved_version_id) {
    const match = versions.find((version) => version.id === project.approved_version_id)
    if (match) return match
  }
  return versions.find((version) => version.status === 'approved') ?? null
}
