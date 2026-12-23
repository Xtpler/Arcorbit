import { ArrowUpRight, Check, Info, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

import { IdeaClarify } from '@/components/home/idea-clarify'
import { TemplateWireframe } from '@/components/home/template-wireframes'
import { Button } from '@/components/ui/button'
import {
  sanitizeIdeaDisplay,
  type IdeaCategoryId,
} from '@/lib/idea-templates'

interface IdeaPreviewProps {
  idea: string
  category: IdeaCategoryId
  onReset: () => void
}

const featureIndexes = [0, 1, 2] as const

export function IdeaPreview({ idea, category, onReset }: IdeaPreviewProps) {
  const { t } = useTranslation()
  const [resolvedCategory, setResolvedCategory] = useState<IdeaCategoryId>(category)
  const [resolvedIdea, setResolvedIdea] = useState(idea)

  if (resolvedCategory === 'other') {
    return (
      <IdeaClarify
        idea={idea}
        onResolved={(nextCategory, nextIdea) => {
          setResolvedCategory(nextCategory)
          setResolvedIdea(nextIdea)
        }}
        onReset={onReset}
      />
    )
  }

  const label = t(`home.ideaGate.templates.${resolvedCategory}.label`)
  const displayIdea = sanitizeIdeaDisplay(resolvedIdea)
  const contactHref = `/start?idea=${encodeURIComponent(resolvedIdea)}`

  return (
    <div className="relative overflow-hidden rounded-card border border-line bg-card p-4 sm:p-6">
      <div className="max-w-xl">
        <p className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
          <Info
            aria-hidden="true"
            className="size-3.5 shrink-0 text-accent-text"
          />
          {t('home.ideaGate.preview.eyebrow')}
        </p>
        <h2 className="mt-2 text-lg font-semibold tracking-tight sm:text-xl">
          {label}
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          {t(`home.ideaGate.templates.${resolvedCategory}.tagline`)}
        </p>
      </div>

      <div className="mt-4">
        <TemplateWireframe
          category={resolvedCategory}
          label={t('home.ideaGate.preview.wireframeLabel', { label })}
        />
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-[1.15fr_0.85fr]">
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted-foreground">
            {t('home.ideaGate.preview.featuresLabel')}
          </p>
          <ul className="mt-2.5 space-y-2">
            {featureIndexes.map((index) => (
              <li
                key={index}
                className="flex items-start gap-2 text-sm leading-relaxed text-foreground/90"
              >
                <Check
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0 text-cyan"
                />
                {t(
                  `home.ideaGate.templates.${resolvedCategory}.features.${index}`,
                )}
              </li>
            ))}
          </ul>
        </div>

        <div className="min-w-0 rounded-button border border-line bg-background p-3.5">
          <p className="text-xs font-medium text-muted-foreground">
            {t('home.ideaGate.preview.ideaLabel')}
          </p>
          <p
            className="mt-2 min-w-0 text-sm leading-relaxed text-foreground [overflow-wrap:anywhere]"
            dir="auto"
          >
            {displayIdea}
          </p>
        </div>
      </div>

      <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
        <Button asChild size="lg" className="sm:flex-1">
          <Link to={contactHref}>
            {t('home.ideaGate.preview.start')}
            <ArrowUpRight
              aria-hidden="true"
              className="size-4 rtl:-scale-x-100"
            />
          </Link>
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="lg"
          onClick={onReset}
        >
          <RotateCcw aria-hidden="true" className="size-4" />
          {t('home.ideaGate.preview.reset')}
        </Button>
      </div>

      <div className="mt-4 flex items-start gap-2 rounded-button border border-line bg-background px-3.5 py-3 text-xs leading-relaxed text-muted-foreground">
        <Info
          aria-hidden="true"
          className="mt-0.5 size-3.5 shrink-0 text-accent-text"
        />
        <p>{t('home.ideaGate.preview.disclaimer')}</p>
      </div>
    </div>
  )
}
