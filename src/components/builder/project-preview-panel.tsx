import { CheckCircle2, RefreshCw, Sparkles } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

import { PreviewFrame } from '@/components/builder/preview-frame'
import { VersionStatusBadge } from '@/components/builder/version-status-badge'
import { ContentState } from '@/components/content/content-state'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { ProjectRow } from '@/lib/supabase/database.types'
import { findApprovedVersion, usePreviewVersions } from '@/lib/supabase/previews'

interface ProjectPreviewPanelProps {
  projectId: string
  project: ProjectRow
}

export function ProjectPreviewPanel({ projectId, project }: ProjectPreviewPanelProps) {
  const { t } = useTranslation()
  const [selectedVersionId, setSelectedVersionId] = useState<string | null>(null)
  const versionsQuery = usePreviewVersions(projectId)
  const versions = useMemo(() => versionsQuery.data ?? [], [versionsQuery.data])

  const approvedVersion = findApprovedVersion(versions, project)
  const selectedVersion =
    versions.find((version) => version.id === selectedVersionId) ??
    approvedVersion ??
    versions[0] ??
    null

  return (
    <section className="mt-7" aria-labelledby="portal-preview-heading">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="portal-preview-heading" className="text-xl font-semibold">
            {t('builder.portalPreviewTitle')}
          </h2>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            {t('builder.portalPreviewDescription')}
          </p>
        </div>
        <Button asChild size="sm" variant="secondary">
          <Link to={`/portal/builder?project=${projectId}`}>
            <Sparkles aria-hidden="true" className="size-4" />
            {t('builder.openBuilder')}
          </Link>
        </Button>
      </div>

      <ContentState
        loading={versionsQuery.isPending}
        error={versionsQuery.isError}
        empty={false}
      />

      {!versionsQuery.isPending && !versionsQuery.isError && versions.length === 0 ? (
        <div className="mt-4 rounded-card border border-line bg-card p-5">
          <p className="text-sm font-semibold">{t('builder.portalPreviewEmptyTitle')}</p>
          <p className="mt-1 max-w-xl text-sm leading-relaxed text-muted-foreground">
            {t('builder.portalPreviewEmptyBody')}
          </p>
          <Button asChild size="sm" className="mt-4">
            <Link to={`/portal/builder?project=${projectId}`}>
              <Sparkles aria-hidden="true" className="size-4" />
              {t('builder.portalPreviewEmptyCta')}
            </Link>
          </Button>
        </div>
      ) : null}

      {selectedVersion ? (
        <>
          {versions.length > 1 ? (
            <div
              role="group"
              aria-label={t('builder.versionsTitle')}
              className="mt-4 flex flex-wrap gap-2"
            >
              {versions.map((version) => {
                const active = version.id === selectedVersion.id
                const isApproved = version.id === project.approved_version_id
                return (
                  <button
                    key={version.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedVersionId(version.id)}
                    className={cn(
                      'inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      active
                        ? 'border-transparent bg-primary text-primary-foreground'
                        : 'border-line bg-card text-muted-foreground hover:border-line-strong hover:text-foreground',
                    )}
                  >
                    {t('builder.versionTitle', { number: version.version_number })}
                    {isApproved ? (
                      <>
                        <CheckCircle2 aria-hidden="true" className="size-3.5 text-cyan" />
                        <span className="sr-only">{t('builder.approvedTag')}</span>
                      </>
                    ) : null}
                  </button>
                )
              })}
            </div>
          ) : null}

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <VersionStatusBadge status={selectedVersion.status} />
            <span className="min-w-0 truncate text-sm text-muted-foreground" dir="auto">
              {selectedVersion.title}
            </span>
            {selectedVersion.rejection_feedback ? (
              <span className="text-xs text-muted-foreground" dir="auto">
                {t('builder.rejectionFeedbackLabel')}: {selectedVersion.rejection_feedback}
              </span>
            ) : null}
          </div>

          <PreviewFrame
            className="mt-3"
            version={selectedVersion}
            heightClass="h-[480px] sm:h-[600px]"
          />
          <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
            <RefreshCw aria-hidden="true" className="size-3.5" />
            {t('builder.portalPreviewHint')}
          </p>
        </>
      ) : null}
    </section>
  )
}
