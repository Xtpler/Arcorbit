import { ArrowUpRight, Check, Clock, RotateCcw } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

import { TemplateWireframe } from '@/components/home/template-wireframes'
import { Button } from '@/components/ui/button'
import type { IdeaTemplateId } from '@/lib/idea-templates'

interface IdeaPreviewProps {
  idea: string
  template: IdeaTemplateId
  onReset: () => void
}

const featureIndexes = [0, 1, 2] as const

export function IdeaPreview({ idea, template, onReset }: IdeaPreviewProps) {
  const { t } = useTranslation()

  const label = t(`home.ideaGate.templates.${template}.label`)
  const contactHref = `/start?idea=${encodeURIComponent(idea)}`

  return (
    <div className="relative overflow-hidden rounded-card border border-line bg-card p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-md">
          <p className="text-xs font-medium text-muted-foreground">
            {t('home.ideaGate.preview.eyebrow')}
          </p>
          <h2 className="mt-2 text-lg font-semibold tracking-tight sm:text-xl">
            {label}
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            {t(`home.ideaGate.templates.${template}.tagline`)}
          </p>
        </div>

        <span className="inline-flex items-center gap-2 rounded-button border border-line bg-background px-3 py-1.5 text-xs text-muted-foreground">
          <Clock aria-hidden="true" className="size-3.5 text-quantum-cyan" />
          <span className="font-medium text-foreground">
            {t(`home.ideaGate.templates.${template}.timeline`)}
          </span>
        </span>
      </div>

      <div className="mt-4">
        <TemplateWireframe
          template={template}
          label={t('home.ideaGate.preview.wireframeLabel', { label })}
        />
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-[1.15fr_0.85fr]">
        <div>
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
                  className="mt-0.5 size-4 shrink-0 text-quantum-cyan"
                />
                {t(
                  `home.ideaGate.templates.${template}.features.${index}`,
                )}
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-button border border-line bg-background p-3.5">
          <p className="text-xs font-medium text-muted-foreground">
            {t('home.ideaGate.preview.ideaLabel')}
          </p>
          <p className="mt-2 text-sm leading-relaxed text-foreground" dir="auto">
            “<bdi>{idea}</bdi>”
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

      <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
        {t('home.ideaGate.preview.note')}
      </p>
    </div>
  )
}
