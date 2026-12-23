import { useQuery } from '@tanstack/react-query'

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

export interface PublicPreviewRequest {
  idea: string
  turnstileToken: string
  signal?: AbortSignal
}

export async function fetchPreviewQuota(): Promise<PreviewQuota> {
  const { data, error } = await supabase.functions.invoke('project-builder', {
    body: { action: 'quota' },
  })
  if (error) throw error
  return data as PreviewQuota
}

export async function createPublicPreview({
  idea,
  turnstileToken,
  signal,
}: PublicPreviewRequest): Promise<PublicPreviewResponse> {
  const { data, error } = await supabase.functions.invoke('project-builder', {
    body: { action: 'preview', idea, turnstileToken },
    signal,
  })
  if (error) throw error
  return data as PublicPreviewResponse
}

export interface BuilderRequest {
  action: 'generate' | 'revert' | 'approve' | 'reject'
  projectId?: string
  versionId?: string
  baseVersionId?: string
  idea?: string
  instruction?: string
  feedback?: string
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
  const { data, error } = await supabase.functions.invoke('project-builder', { body })
  if (error) {
    throw error
  }
  return data as BuilderResponse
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
