import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  History,
  LoaderCircle,
  LogIn,
  Plus,
  RotateCcw,
  Sparkles,
  ThumbsDown,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'

import { PreviewFrame } from '@/components/builder/preview-frame'
import { VersionStatusBadge } from '@/components/builder/version-status-badge'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/use-auth'
import { getFunctionErrorCode, messageKeyForFunctionError } from '@/lib/functions-error'
import { cn } from '@/lib/utils'
import type { ProjectPreviewVersionRow } from '@/lib/supabase/database.types'
import {
  runBuilderAction,
  usePreviewVersions,
  type BuilderRequest,
  type BuilderResponse,
} from '@/lib/supabase/previews'
import { useProject } from '@/lib/supabase/projects'

const SUGGESTION_KEYS = [
  'builder.suggestions.color',
  'builder.suggestions.login',
  'builder.suggestions.commerce',
  'builder.suggestions.minimal',
] as const

function BuilderStartSurface({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  const { t } = useTranslation()

  return (
    <div className="overflow-hidden rounded-card border border-line bg-card shadow-[0_18px_50px_-36px_rgba(76,29,149,0.45)]">
      <div className="flex items-center gap-2 border-b border-line bg-card-strong px-3 py-2">
        <span aria-hidden="true" className="flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-line-strong" />
          <span className="size-2 rounded-full bg-line-strong" />
          <span className="size-2 rounded-full bg-cyan/70" />
        </span>
        <span className="text-xs font-semibold">{t('builder.livePreview')}</span>
      </div>
      <div
        className={cn(
          'flex min-h-[340px] items-center justify-center overflow-hidden p-4 sm:min-h-[420px] sm:p-6',
          className,
        )}
        style={{
          backgroundImage:
            'radial-gradient(circle at 20% 20%, rgba(124, 58, 237, 0.16), transparent 55%), radial-gradient(circle at 80% 80%, rgba(34, 211, 238, 0.12), transparent 50%)',
        }}
      >
        {children}
      </div>
    </div>
  )
}

interface LiveProjectBuilderProps {
  mode: 'home' | 'portal'
  idea: string
  projectId?: string
  onProjectCreated?: (projectId: string) => void
}

export function LiveProjectBuilder({
  mode,
  idea,
  projectId,
  onProjectCreated,
}: LiveProjectBuilderProps) {
  const { t, i18n } = useTranslation()
  const { user, loading: authLoading } = useAuth()
  const queryClient = useQueryClient()

  const [createdProjectId, setCreatedProjectId] = useState<string | null>(null)
  const activeProjectId = projectId ?? createdProjectId
  const [selectedVersionId, setSelectedVersionId] = useState<string | null>(null)
  const [instruction, setInstruction] = useState('')
  const [instructionError, setInstructionError] = useState('')
  const [actionError, setActionError] = useState('')
  const [failedRequest, setFailedRequest] = useState<BuilderRequest | null>(null)
  const [stageIndex, setStageIndex] = useState(0)
  const [rejectOpen, setRejectOpen] = useState(false)
  const [rejectFeedback, setRejectFeedback] = useState('')
  const [approval, setApproval] = useState<{ projectId: string; versionNumber: number } | null>(null)

  const instructionRef = useRef<HTMLTextAreaElement>(null)

  const projectQuery = useProject(activeProjectId ?? undefined)
  const versionsQuery = usePreviewVersions(activeProjectId ?? undefined)

  const versions = useMemo(() => versionsQuery.data ?? [], [versionsQuery.data])
  const project = projectQuery.data ?? null

  const selectedVersion = useMemo(() => {
    if (versions.length === 0) {
      return null
    }
    return versions.find((version) => version.id === selectedVersionId) ?? versions[0]
  }, [selectedVersionId, versions])

  const sourceIdea = useMemo(() => {
    const fromProp = idea.trim()
    if (fromProp) {
      return fromProp.slice(0, 600)
    }
    const description = project?.description?.trim() ?? ''
    if (description) {
      return description.slice(0, 600)
    }
    return (project?.title ?? '').trim().slice(0, 600)
  }, [idea, project?.description, project?.title])

  const dateFormatter = useMemo(
    () => new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: 'medium' }),
    [i18n.resolvedLanguage],
  )

  const mutation = useMutation({
    mutationFn: (request: BuilderRequest) => runBuilderAction(request),
    onSuccess: (result: BuilderResponse, request: BuilderRequest) => {
      const savedProject = result.project
      const savedVersion = result.version

      if (!request.projectId) {
        setCreatedProjectId(savedProject.id)
      }
      queryClient.setQueryData(['project', savedProject.id], savedProject)
      queryClient.setQueryData<ProjectPreviewVersionRow[]>(
        ['preview-versions', savedProject.id],
        (current) => {
          const list = Array.isArray(current) ? current : []
          return [savedVersion, ...list.filter((item) => item.id !== savedVersion.id)].sort(
            (left, right) => right.version_number - left.version_number,
          )
        },
      )
      setSelectedVersionId(savedVersion.id)
      setFailedRequest(null)
      setActionError('')
      setInstructionError('')
      if (user) {
        void queryClient.invalidateQueries({ queryKey: ['projects', user.id] })
      }

      if (request.action === 'generate') {
        setInstruction('')
        setRejectOpen(false)
        setRejectFeedback('')
        setApproval(null)
        toast.success(t('builder.toasts.generated', { version: savedVersion.version_number }))
        if (!request.projectId) {
          onProjectCreated?.(savedProject.id)
        }
      } else if (request.action === 'revert') {
        setInstruction('')
        setRejectOpen(false)
        setRejectFeedback('')
        setApproval(null)
        toast.success(t('builder.toasts.restored', { version: savedVersion.version_number }))
      } else if (request.action === 'approve') {
        setApproval({ projectId: savedProject.id, versionNumber: savedVersion.version_number })
        setRejectOpen(false)
        toast.success(t('builder.toasts.approved', { version: savedVersion.version_number }))
        if (user) {
          void queryClient.invalidateQueries({ queryKey: ['notifications', user.id] })
        }
        void queryClient.invalidateQueries({ queryKey: ['project-files', savedProject.id] })
      } else if (request.action === 'reject') {
        const feedback = (request.feedback ?? '').trim()
        setRejectOpen(false)
        setRejectFeedback('')
        setApproval(null)
        if (feedback) {
          setInstruction(feedback.slice(0, 600))
        }
        toast.success(t('builder.toasts.rejected'))
        window.requestAnimationFrame(() => instructionRef.current?.focus())
      }
    },
    onError: (error: unknown, request: BuilderRequest) => {
      void (async () => {
        const code = await getFunctionErrorCode(error)
        const message =
          code === 'unauthorized'
            ? t('builder.signInRequired')
            : code === 'rate_limited'
              ? t('builder.limitReached')
              : t(messageKeyForFunctionError(code))
        setActionError(message)
        setFailedRequest(request)
        toast.error(message)
      })()
    },
  })

  const pendingAction = mutation.isPending ? mutation.variables?.action : undefined
  const isGenerating = pendingAction === 'generate'
  const isApproving = pendingAction === 'approve'
  const isRejecting = pendingAction === 'reject'
  const isRestoring = pendingAction === 'revert'

  useEffect(() => {
    if (!isGenerating) {
      return undefined
    }
    const timer = window.setInterval(() => {
      setStageIndex((current) => Math.min(current + 1, 3))
    }, 2400)
    return () => window.clearInterval(timer)
  }, [isGenerating])

  const stageMessages = [
    t('builder.stages.analyzing'),
    t('builder.stages.planning'),
    t('builder.stages.designing'),
    t('builder.stages.building'),
  ]
  const busyLabel = stageMessages[Math.min(stageIndex, stageMessages.length - 1)]
  const frameHeight = mode === 'home' ? 'h-[480px] sm:h-[580px]' : 'h-[520px] sm:h-[640px]'

  const isApprovedCurrent = Boolean(
    selectedVersion &&
      project?.approved_version_id === selectedVersion.id &&
      selectedVersion.status === 'approved',
  )

  const projectLoading = Boolean(activeProjectId) && projectQuery.isPending && !projectQuery.data
  const versionsLoading = Boolean(activeProjectId) && versionsQuery.isPending && !versionsQuery.data
  const initialLoading = authLoading || projectLoading || versionsLoading
  const projectFailed = Boolean(activeProjectId) && projectQuery.isError && !projectQuery.data
  const versionsFailed = Boolean(activeProjectId) && versionsQuery.isError && !versionsQuery.data

  function changeSummaryFor(version: ProjectPreviewVersionRow): string {
    const summary = version.change_summary?.trim() ?? ''
    const restored = /^Restored from v(\d+)$/.exec(summary)
    if (restored) {
      return t('builder.restoredFrom', { version: Number(restored[1]) })
    }
    return summary || t('builder.noChangeSummary')
  }

  function clearActionError() {
    setActionError('')
    setFailedRequest(null)
  }

  function triggerGenerate() {
    if (!user || mutation.isPending) {
      return
    }
    const base = selectedVersion
    const trimmedInstruction = instruction.trim()
    if (base) {
      if (trimmedInstruction.length < 2) {
        setInstructionError(t('builder.instructionRequired'))
        instructionRef.current?.focus()
        return
      }
    } else if (!sourceIdea.trim()) {
      setActionError(t('builder.ideaRequired'))
      return
    }
    setInstructionError('')
    clearActionError()
    setStageIndex(0)
    const request: BuilderRequest = base
      ? {
          action: 'generate',
          projectId: activeProjectId ?? undefined,
          baseVersionId: base.id,
          instruction: trimmedInstruction.slice(0, 600),
          idea: sourceIdea,
        }
      : {
          action: 'generate',
          projectId: activeProjectId ?? undefined,
          idea: sourceIdea,
        }
    mutation.mutate(request)
  }

  function retryFailed() {
    if (!failedRequest || mutation.isPending) {
      return
    }
    setActionError('')
    setFailedRequest(null)
    if (failedRequest.action === 'generate') {
      setStageIndex(0)
    }
    mutation.mutate(failedRequest)
  }

  function triggerApprove() {
    if (!user || !activeProjectId || !selectedVersion || mutation.isPending) {
      return
    }
    if (selectedVersion.status === 'rejected' || isApprovedCurrent) {
      return
    }
    clearActionError()
    mutation.mutate({
      action: 'approve',
      projectId: activeProjectId,
      versionId: selectedVersion.id,
    })
  }

  function triggerReject() {
    if (!user || !activeProjectId || !selectedVersion || mutation.isPending) {
      return
    }
    if (selectedVersion.status === 'approved') {
      return
    }
    clearActionError()
    mutation.mutate({
      action: 'reject',
      projectId: activeProjectId,
      versionId: selectedVersion.id,
      feedback: rejectFeedback.trim().slice(0, 600),
    })
  }

  function triggerRestore(version: ProjectPreviewVersionRow) {
    if (!user || !activeProjectId || mutation.isPending) {
      return
    }
    setInstructionError('')
    clearActionError()
    setRejectOpen(false)
    setRejectFeedback('')
    setApproval(null)
    mutation.mutate({
      action: 'revert',
      projectId: activeProjectId,
      versionId: version.id,
    })
  }

  function selectVersion(versionId: string) {
    setSelectedVersionId(versionId)
    setRejectOpen(false)
    setRejectFeedback('')
    setInstructionError('')
  }

  function applySuggestion(text: string) {
    if (mutation.isPending) {
      return
    }
    setInstruction((current) => {
      const trimmed = current.trim()
      if (!trimmed) {
        return text
      }
      if (trimmed.includes(text)) {
        return trimmed
      }
      return `${trimmed} ${text}`.slice(0, 600)
    })
    setInstructionError('')
    window.requestAnimationFrame(() => instructionRef.current?.focus())
  }

  const builderPath = `/portal/builder?idea=${encodeURIComponent(sourceIdea)}`

  if (initialLoading) {
    return (
      <PreviewFrame
        version={null}
        busy
        busyTitle={t('builder.loadingTitle')}
        busyLabel={activeProjectId ? t('builder.loadingProject') : t('builder.loadingSession')}
        heightClass={frameHeight}
      />
    )
  }

  if (projectFailed || versionsFailed) {
    return (
      <div role="alert" className="rounded-card border border-glow/40 bg-glow/10 p-5">
        <div className="flex items-start gap-2.5">
          <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-glow" />
          <div>
            <p className="text-sm font-semibold">{t('builder.loadErrorTitle')}</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {t('builder.loadErrorBody')}
            </p>
          </div>
        </div>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          className="mt-3"
          onClick={() => {
            if (projectFailed) void projectQuery.refetch()
            if (versionsFailed) void versionsQuery.refetch()
          }}
        >
          <RotateCcw aria-hidden="true" className="size-4" />
          {t('builder.retry')}
        </Button>
      </div>
    )
  }

  if (!selectedVersion) {
    if (isGenerating) {
      return (
        <PreviewFrame
          version={null}
          busy
          busyLabel={busyLabel}
          heightClass={frameHeight}
        />
      )
    }

    if (!user) {
      return (
        <BuilderStartSurface
          className={mode === 'home' ? 'sm:min-h-[380px]' : undefined}
        >
          <div className="w-full max-w-md rounded-card border border-line bg-card/95 p-5 text-center shadow-[0_16px_44px_-30px_rgba(76,29,149,0.55)] sm:p-6">
            <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-gate-violet/15 text-accent-text">
              <Sparkles aria-hidden="true" className="size-5" />
            </div>
            <h3 className="mt-3 text-lg font-semibold tracking-tight">
              {t('builder.signInTitle')}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {t('builder.signInBody')}
            </p>
            <Button asChild size="lg" className="mt-4 w-full sm:w-auto">
              <Link to="/portal/login" state={{ from: builderPath }}>
                <LogIn aria-hidden="true" className="size-4" />
                {t('builder.signInCta')}
              </Link>
            </Button>
            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
              {t('builder.signInNote')}
            </p>
          </div>
        </BuilderStartSurface>
      )
    }

    return (
      <BuilderStartSurface className={mode === 'home' ? 'sm:min-h-[380px]' : undefined}>
        <div className="w-full max-w-lg rounded-card border border-line bg-card/95 p-5 text-center shadow-[0_16px_44px_-30px_rgba(76,29,149,0.55)] sm:p-6">
          <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-gate-violet/15 text-accent-text">
            <Sparkles aria-hidden="true" className="size-5" />
          </div>
          <h3 className="mt-3 text-lg font-semibold tracking-tight">
            {t('builder.startTitle')}
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {t('builder.startBody')}
          </p>
          <div className="mt-4 rounded-button border border-line bg-background p-3 text-start">
            <p className="text-xs font-medium text-muted-foreground">
              {t('builder.basedOnIdea')}
            </p>
            <p
              dir="auto"
              className="mt-1 text-sm leading-relaxed text-foreground [overflow-wrap:anywhere]"
            >
              {sourceIdea || t('builder.ideaRequired')}
            </p>
          </div>
          {actionError ? (
            <div
              role="alert"
              className="mt-4 flex flex-col gap-3 rounded-button border border-glow/40 bg-glow/10 p-3 text-start sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0 text-glow"
                />
                <p className="text-sm leading-relaxed">{actionError}</p>
              </div>
              {failedRequest ? (
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={retryFailed}
                  disabled={mutation.isPending}
                  className="sm:shrink-0"
                >
                  <RotateCcw aria-hidden="true" className="size-4" />
                  {t('builder.retry')}
                </Button>
              ) : null}
            </div>
          ) : null}
          <Button
            type="button"
            size="lg"
            className="mt-4 w-full sm:w-auto"
            onClick={triggerGenerate}
            disabled={mutation.isPending || !sourceIdea.trim()}
          >
            <Sparkles aria-hidden="true" className="size-4" />
            {t('builder.createButton')}
          </Button>
          <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
            {t('builder.startNote')}
          </p>
        </div>
      </BuilderStartSurface>
    )
  }

  return (
    <div className="space-y-4">
      <PreviewFrame
        version={selectedVersion}
        busy={isGenerating}
        busyLabel={busyLabel}
        heightClass={frameHeight}
      />

      {actionError ? (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-card border border-glow/40 bg-glow/10 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-glow"
            />
            <p className="text-sm leading-relaxed">{actionError}</p>
          </div>
          {failedRequest ? (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={retryFailed}
              disabled={mutation.isPending}
              className="sm:shrink-0"
            >
              <RotateCcw aria-hidden="true" className="size-4" />
              {t('builder.retry')}
            </Button>
          ) : null}
        </div>
      ) : null}

      {approval ? (
        <div
          role="status"
          className="rounded-card border border-cyan/40 bg-cyan/10 p-4 sm:p-5"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-3">
              <CheckCircle2
                aria-hidden="true"
                className="mt-0.5 size-5 shrink-0 text-cyan"
              />
              <div>
                <p className="text-sm font-semibold">
                  {t('builder.approvedTitle', { version: approval.versionNumber })}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {t('builder.approvedBody')}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 sm:shrink-0">
              <Button asChild size="sm">
                <Link to={`/portal/projects/${approval.projectId}`}>
                  {t('builder.goToProject')}
                  <ArrowRight
                    aria-hidden="true"
                    className="size-4 rtl:-scale-x-100"
                  />
                </Link>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => setApproval(null)}
              >
                {t('builder.continueRefining')}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[1.05fr_0.95fr]">
        <section
          aria-labelledby="builder-editor-heading"
          className="rounded-card border border-line bg-card p-4 sm:p-5"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2
                id="builder-editor-heading"
                className="text-base font-semibold tracking-tight"
              >
                {t('builder.editorTitle')}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                {t('builder.editorHint')}
              </p>
            </div>
            <Sparkles
              aria-hidden="true"
              className="mt-0.5 size-5 shrink-0 text-accent-text"
            />
          </div>

          <div className="mt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="builder-instruction"
                className="text-xs font-medium text-foreground"
              >
                {t('builder.instructionLabel')}
              </label>
              <span className="text-xs text-muted-foreground">
                {t('builder.basedOn', { version: selectedVersion.version_number })}
              </span>
            </div>
            <textarea
              ref={instructionRef}
              id="builder-instruction"
              value={instruction}
              onChange={(event) => {
                setInstruction(event.target.value)
                if (instructionError) {
                  setInstructionError('')
                }
              }}
              maxLength={600}
              rows={3}
              dir="auto"
              disabled={mutation.isPending}
              placeholder={t('builder.instructionPlaceholder')}
              aria-invalid={Boolean(instructionError) || undefined}
              aria-describedby={
                instructionError
                  ? 'builder-instruction-error builder-instruction-hint'
                  : 'builder-instruction-hint'
              }
              className="mt-1.5 w-full resize-y rounded-button border border-line bg-background p-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
            />
            <div
              id="builder-instruction-hint"
              className="mt-1.5 flex items-start justify-between gap-3 text-xs text-muted-foreground"
            >
              <span>{t('builder.instructionHint')}</span>
              <span aria-hidden="true" className="shrink-0 tabular-nums">
                {instruction.length}/600
              </span>
            </div>
            {instructionError ? (
              <p
                id="builder-instruction-error"
                role="alert"
                className="mt-2 text-xs font-medium text-glow"
              >
                {instructionError}
              </p>
            ) : null}
          </div>

          <div className="mt-4">
            <p className="text-xs font-medium text-muted-foreground">
              {t('builder.suggestionsLabel')}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {SUGGESTION_KEYS.map((key) => (
                <button
                  key={key}
                  type="button"
                  disabled={mutation.isPending}
                  onClick={() => applySuggestion(t(key))}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-line bg-background px-3 py-1.5 text-start text-xs font-medium text-foreground transition-colors hover:border-line-strong hover:bg-card-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
                >
                  <Plus
                    aria-hidden="true"
                    className="size-3.5 shrink-0 text-accent-text"
                  />
                  {t(key)}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button
              type="button"
              onClick={triggerGenerate}
              disabled={mutation.isPending}
            >
              {isGenerating ? (
                <LoaderCircle
                  aria-hidden="true"
                  className="size-4 motion-safe:animate-spin"
                />
              ) : (
                <Sparkles aria-hidden="true" className="size-4" />
              )}
              {isGenerating
                ? t('builder.generatingButton')
                : t('builder.updateButton')}
            </Button>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {t('builder.preserveNote')}
            </p>
          </div>
        </section>

        <div className="space-y-4">
          <section
            aria-labelledby="builder-selected-heading"
            className="rounded-card border border-line bg-card p-4 sm:p-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-medium text-muted-foreground">
                  {t('builder.currentVersionEyebrow')}
                </p>
                <h2
                  id="builder-selected-heading"
                  className="mt-1 text-base font-semibold tracking-tight"
                >
                  {t('builder.versionTitle', {
                    number: selectedVersion.version_number,
                  })}
                </h2>
              </div>
              <VersionStatusBadge status={selectedVersion.status} />
            </div>

            <p className="mt-2 text-sm font-medium" dir="auto">
              {selectedVersion.title}
            </p>
            <p
              className="mt-1 text-xs leading-relaxed text-muted-foreground"
              dir="auto"
            >
              {changeSummaryFor(selectedVersion)}
            </p>

            {selectedVersion.instruction ? (
              <div className="mt-3 rounded-button border border-line bg-background p-3">
                <p className="text-xs font-medium text-muted-foreground">
                  {t('builder.instructionUsedLabel')}
                </p>
                <p
                  className="mt-1 text-xs leading-relaxed text-foreground"
                  dir="auto"
                >
                  {selectedVersion.instruction}
                </p>
              </div>
            ) : null}

            {selectedVersion.rejection_feedback ? (
              <div className="mt-3 rounded-button border border-glow/40 bg-glow/10 p-3">
                <p className="text-xs font-medium text-foreground">
                  {t('builder.rejectionFeedbackLabel')}
                </p>
                <p
                  className="mt-1 text-xs leading-relaxed text-muted-foreground"
                  dir="auto"
                >
                  {selectedVersion.rejection_feedback}
                </p>
              </div>
            ) : null}

            {isApprovedCurrent ? (
              <p className="mt-3 flex items-start gap-2 rounded-button border border-cyan/40 bg-cyan/10 px-3 py-2 text-xs font-medium">
                <CheckCircle2
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0 text-cyan"
                />
                {t('builder.currentApprovedNote')}
              </p>
            ) : null}

            <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              <Button
                type="button"
                onClick={triggerApprove}
                disabled={
                  mutation.isPending ||
                  selectedVersion.status === 'rejected' ||
                  isApprovedCurrent
                }
                className="sm:flex-1"
              >
                {isApproving ? (
                  <LoaderCircle
                    aria-hidden="true"
                    className="size-4 motion-safe:animate-spin"
                  />
                ) : (
                  <CheckCircle2 aria-hidden="true" className="size-4" />
                )}
                {isApproving
                  ? t('builder.approvingButton')
                  : isApprovedCurrent
                    ? t('builder.approvedButton')
                    : t('builder.approveButton')}
              </Button>
              {selectedVersion.status !== 'approved' ? (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setRejectOpen(true)
                    setRejectFeedback(selectedVersion.rejection_feedback ?? '')
                  }}
                  disabled={mutation.isPending}
                >
                  <ThumbsDown aria-hidden="true" className="size-4" />
                  {selectedVersion.status === 'rejected'
                    ? t('builder.updateRejectionButton')
                    : t('builder.rejectButton')}
                </Button>
              ) : null}
            </div>

            {isApprovedCurrent ? (
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                {t('builder.approvedHint')}
              </p>
            ) : null}
            {selectedVersion.status === 'rejected' && !rejectOpen ? (
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                {t('builder.rejectedHint')}
              </p>
            ) : null}

            {rejectOpen ? (
              <div className="mt-4 rounded-button border border-line bg-background p-3">
                <label
                  htmlFor="builder-reject-feedback"
                  className="text-xs font-medium text-foreground"
                >
                  {t('builder.rejectLabel')}
                </label>
                <textarea
                  id="builder-reject-feedback"
                  value={rejectFeedback}
                  onChange={(event) => setRejectFeedback(event.target.value)}
                  maxLength={600}
                  rows={2}
                  dir="auto"
                  disabled={isRejecting}
                  placeholder={t('builder.rejectPlaceholder')}
                  className="mt-1.5 w-full resize-y rounded-button border border-line bg-card p-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
                />
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {t('builder.rejectHint')}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    onClick={triggerReject}
                    disabled={mutation.isPending}
                  >
                    {isRejecting ? (
                      <LoaderCircle
                        aria-hidden="true"
                        className="size-4 motion-safe:animate-spin"
                      />
                    ) : (
                      <ThumbsDown aria-hidden="true" className="size-4" />
                    )}
                    {isRejecting
                      ? t('builder.rejectingButton')
                      : t('builder.confirmRejectButton')}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setRejectOpen(false)
                      setRejectFeedback('')
                    }}
                    disabled={isRejecting}
                  >
                    {t('builder.cancelButton')}
                  </Button>
                </div>
              </div>
            ) : null}
          </section>

          <section
            aria-labelledby="builder-versions-heading"
            className="rounded-card border border-line bg-card p-4 sm:p-5"
          >
            <div className="flex items-center justify-between gap-2">
              <h2
                id="builder-versions-heading"
                className="text-base font-semibold tracking-tight"
              >
                {t('builder.versionsTitle')}
              </h2>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-background px-2.5 py-1 text-xs text-muted-foreground">
                <History aria-hidden="true" className="size-3.5" />
                <span className="tabular-nums">{versions.length}</span>
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {t('builder.versionsHint')}
            </p>

            {versions.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">
                {t('builder.noVersions')}
              </p>
            ) : (
              <ol className="mt-3 space-y-2">
                {versions.map((version, index) => {
                  const isSelected = version.id === selectedVersion.id
                  const isLatest = index === 0
                  const isApprovedVersion = project?.approved_version_id === version.id
                  const restoringThis = isRestoring && mutation.variables?.versionId === version.id
                  return (
                    <li
                      key={version.id}
                      className={cn(
                        'rounded-button border p-3',
                        isSelected
                          ? 'border-accent-text/60 bg-background ring-1 ring-accent-text/20'
                          : 'border-line bg-background/60',
                      )}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <button
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => selectVersion(version.id)}
                          className="min-w-0 flex-1 rounded-button text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <span className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold">
                              {t('builder.versionTitle', {
                                number: version.version_number,
                              })}
                            </span>
                            <VersionStatusBadge status={version.status} />
                            {isApprovedVersion && version.status !== 'approved' ? (
                              <span className="inline-flex items-center gap-1 text-xs font-medium text-accent-text">
                                <CheckCircle2
                                  aria-hidden="true"
                                  className="size-3.5"
                                />
                                {t('builder.approvedTag')}
                              </span>
                            ) : null}
                            {isLatest ? (
                              <span className="rounded-full border border-line px-2 py-0.5 text-xs text-muted-foreground">
                                {t('builder.latestTag')}
                              </span>
                            ) : null}
                          </span>
                          <span
                            className="mt-1 block truncate text-xs text-muted-foreground"
                            dir="auto"
                          >
                            {version.title}
                          </span>
                          <span
                            className="mt-1 block text-xs leading-relaxed text-muted-foreground"
                            dir="auto"
                          >
                            {changeSummaryFor(version)}
                          </span>
                          <time className="mt-1 block text-xs text-muted-foreground">
                            {dateFormatter.format(new Date(version.created_at))}
                          </time>
                        </button>
                        {!isLatest ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            disabled={mutation.isPending}
                            onClick={() => triggerRestore(version)}
                            className="shrink-0"
                          >
                            {restoringThis ? (
                              <LoaderCircle
                                aria-hidden="true"
                                className="size-4 motion-safe:animate-spin"
                              />
                            ) : (
                              <RotateCcw aria-hidden="true" className="size-4" />
                            )}
                            <span className="hidden sm:inline">
                              {t('builder.restoreButton')}
                            </span>
                            <span className="sr-only sm:hidden">
                              {t('builder.restoreVersionLabel', {
                                number: version.version_number,
                              })}
                            </span>
                          </Button>
                        ) : null}
                      </div>
                    </li>
                  )
                })}
              </ol>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
