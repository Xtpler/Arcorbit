import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, Sparkles } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router-dom'

import { LiveProjectBuilder } from '@/components/builder/live-project-builder'
import { PortalFrame } from '@/components/portal/portal-frame'
import { ContentState } from '@/components/content/content-state'
import { Button } from '@/components/ui/button'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { fetchProject } from '@/lib/supabase/projects'

const MAX_IDEA_LENGTH = 600

export function PortalBuilderPage() {
  const { t } = useTranslation()
  const [searchParams, setSearchParams] = useSearchParams()
  const [ideaDraft, setIdeaDraft] = useState('')
  const [ideaError, setIdeaError] = useState('')

  const projectParam = searchParams.get('project')?.trim() ?? ''
  const ideaParam = (searchParams.get('idea') ?? '').trim().slice(0, MAX_IDEA_LENGTH)

  const projectQuery = useQuery({
    queryKey: ['project', projectParam],
    queryFn: () => fetchProject(projectParam),
    enabled: Boolean(projectParam),
  })

  useDocumentTitle(projectQuery.data?.title ?? t('builder.pageTitle'))

  function handleProjectCreated(projectId: string) {
    const next = new URLSearchParams(searchParams)
    next.delete('idea')
    next.set('project', projectId)
    setSearchParams(next, { replace: true })
  }

  function startIdea(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmed = ideaDraft.trim()
    if (!trimmed) {
      setIdeaError(t('builder.ideaRequired'))
      return
    }
    setIdeaError('')
    const next = new URLSearchParams(searchParams)
    next.set('idea', trimmed.slice(0, MAX_IDEA_LENGTH))
    setSearchParams(next)
  }

  let content: ReactNode
  if (projectParam) {
    if (projectQuery.isPending) {
      content = <ContentState loading error={false} empty={false} />
    } else if (projectQuery.isError && !projectQuery.data) {
      content = (
        <div role="alert" className="rounded-card border border-line bg-card p-5">
          <p className="text-sm font-semibold">{t('builder.loadErrorTitle')}</p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {t('builder.loadErrorBody')}
          </p>
          <Button asChild size="sm" variant="secondary" className="mt-4">
            <Link to="/portal">{t('portal.dashboard')}</Link>
          </Button>
        </div>
      )
    } else if (projectQuery.data) {
      content = (
        <LiveProjectBuilder
          mode="portal"
          projectId={projectParam}
          idea={ideaParam}
          onProjectCreated={handleProjectCreated}
        />
      )
    } else {
      content = <ContentState loading={false} error={false} empty={false} />
    }
  } else if (ideaParam) {
    content = (
      <LiveProjectBuilder
        mode="portal"
        idea={ideaParam}
        onProjectCreated={handleProjectCreated}
      />
    )
  } else {
    content = (
      <section
        aria-labelledby="builder-start-heading"
        className="mx-auto max-w-2xl rounded-card border border-line bg-card p-5 sm:p-7"
      >
        <div className="flex size-12 items-center justify-center rounded-full bg-gate-violet/15 text-accent-text">
          <Sparkles aria-hidden="true" className="size-5" />
        </div>
        <h2 id="builder-start-heading" className="mt-4 text-xl font-semibold tracking-tight sm:text-2xl">
          {t('builder.startIdeaTitle')}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {t('builder.startIdeaBody')}
        </p>
        <form className="mt-5" onSubmit={startIdea}>
          <label htmlFor="builder-start-idea" className="text-xs font-medium text-foreground">
            {t('builder.startIdeaLabel')}
          </label>
          <textarea
            id="builder-start-idea"
            value={ideaDraft}
            onChange={(event) => {
              setIdeaDraft(event.target.value)
              if (ideaError) setIdeaError('')
            }}
            maxLength={MAX_IDEA_LENGTH}
            rows={4}
            dir="auto"
            placeholder={t('builder.startIdeaPlaceholder')}
            aria-invalid={Boolean(ideaError) || undefined}
            aria-describedby={ideaError ? 'builder-start-idea-error' : undefined}
            className="mt-1.5 w-full resize-y rounded-button border border-line bg-background p-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          {ideaError ? (
            <p id="builder-start-idea-error" role="alert" className="mt-2 text-xs font-medium text-glow">
              {ideaError}
            </p>
          ) : null}
          <Button type="submit" size="lg" className="mt-4 w-full sm:w-auto">
            <Sparkles aria-hidden="true" className="size-4" />
            {t('builder.startIdeaCta')}
          </Button>
        </form>
      </section>
    )
  }

  return (
    <PortalFrame>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <Link
            to="/portal"
            className="inline-flex items-center gap-1.5 rounded-button text-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowLeft aria-hidden="true" className="size-4 rtl:-scale-x-100" />
            {t('portal.dashboard')}
          </Link>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
            {projectQuery.data?.title ?? t('builder.pageTitle')}
          </h1>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            {t('builder.pageDescription')}
          </p>
        </div>
        {projectQuery.data ? (
          <span className="rounded-full border border-line bg-card px-3 py-1 text-sm">
            {t(`portal.statusLabels.${projectQuery.data.status}`, {
              defaultValue: projectQuery.data.status,
            })}
          </span>
        ) : null}
      </div>
      {content}
    </PortalFrame>
  )
}
