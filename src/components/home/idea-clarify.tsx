import { ArrowUpRight, Info, MessageCircleQuestion, RotateCcw } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

import { TemplateWireframe } from '@/components/home/template-wireframes'
import { Button } from '@/components/ui/button'
import {
  resolveIdeaCategory,
  sanitizeIdeaDisplay,
  type KnownIdeaCategoryId,
} from '@/lib/idea-templates'

interface IdeaClarifyProps {
  idea: string
  onResolved: (category: KnownIdeaCategoryId, resolvedIdea: string) => void
  onReset: () => void
}

interface QuestionFieldProps {
  id: string
  index: number
  label: string
  placeholder: string
  value: string
  onChange: (value: string) => void
}

function QuestionField({
  id,
  index,
  label,
  placeholder,
  value,
  onChange,
}: QuestionFieldProps) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label
        htmlFor={id}
        className="flex items-center gap-1.5 text-sm font-medium text-foreground"
      >
        <span
          aria-hidden="true"
          className="flex size-5 shrink-0 items-center justify-center rounded-full bg-gate-violet/15 font-mono text-[10px] font-semibold text-accent-text"
        >
          {index + 1}
        </span>
        {label}
      </label>
      <input
        id={id}
        dir="auto"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        maxLength={120}
        autoComplete="off"
        className="h-11 w-full rounded-button border border-line bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-accent-text/60 focus:outline-none focus:ring-2 focus:ring-ring/30"
      />
    </div>
  )
}

export function IdeaClarify({ idea, onResolved, onReset }: IdeaClarifyProps) {
  const { t } = useTranslation()
  const [what, setWhat] = useState('')
  const [who, setWho] = useState('')
  const [features, setFeatures] = useState('')
  const [stillUnsure, setStillUnsure] = useState(false)
  const [checking, setChecking] = useState(false)

  const displayIdea = sanitizeIdeaDisplay(idea)
  const combinedIdea = [idea, what, who, features]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(' ')
  const briefHref = `/start?idea=${encodeURIComponent(combinedIdea || idea)}`

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    if (checking) return
    setChecking(true)
    const match = await resolveIdeaCategory(combinedIdea || idea)
    setChecking(false)

    if (match.confident) {
      setStillUnsure(false)
      onResolved(match.category, combinedIdea || idea)
      return
    }
    setStillUnsure(true)
  }

  function updateAnswer(setter: (value: string) => void, value: string): void {
    setter(value)
    if (stillUnsure) setStillUnsure(false)
  }

  return (
    <div className="relative overflow-hidden rounded-card border border-line bg-card p-4 sm:p-6">
      <p className="text-xs font-medium text-muted-foreground">
        {t('home.ideaGate.clarify.eyebrow')}
      </p>

      <div className="mt-2 flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-button border border-line bg-background text-cyan">
          <MessageCircleQuestion aria-hidden="true" className="size-5" />
        </span>
        <div className="min-w-0">
          <h2 className="text-lg font-semibold tracking-tight sm:text-xl">
            {t('home.ideaGate.clarify.title')}
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            {t('home.ideaGate.clarify.description')}
          </p>
        </div>
      </div>

      <div className="mt-4 rounded-button border border-line bg-background p-3.5">
        <p className="text-xs font-medium text-muted-foreground">
          {t('home.ideaGate.clarify.ideaLabel')}
        </p>
        <p
          className="mt-2 min-w-0 text-sm leading-relaxed text-foreground [overflow-wrap:anywhere]"
          dir="auto"
        >
          {displayIdea}
        </p>
      </div>

      <div className="mt-4">
        <TemplateWireframe
          category="other"
          label={t('home.ideaGate.clarify.wireframeLabel')}
        />
      </div>

      <form onSubmit={handleSubmit} noValidate className="mt-5">
        <div className="grid gap-3 sm:grid-cols-3">
          <QuestionField
            id="idea-clarify-what"
            index={0}
            label={t('home.ideaGate.clarify.questions.what.label')}
            placeholder={t('home.ideaGate.clarify.questions.what.placeholder')}
            value={what}
            onChange={(value) => updateAnswer(setWhat, value)}
          />
          <QuestionField
            id="idea-clarify-who"
            index={1}
            label={t('home.ideaGate.clarify.questions.who.label')}
            placeholder={t('home.ideaGate.clarify.questions.who.placeholder')}
            value={who}
            onChange={(value) => updateAnswer(setWho, value)}
          />
          <QuestionField
            id="idea-clarify-features"
            index={2}
            label={t('home.ideaGate.clarify.questions.features.label')}
            placeholder={t('home.ideaGate.clarify.questions.features.placeholder')}
            value={features}
            onChange={(value) => updateAnswer(setFeatures, value)}
          />
        </div>

        {stillUnsure ? (
          <p
            role="status"
            className="mt-3 rounded-button border border-accent-text/30 bg-background px-3.5 py-2.5 text-sm leading-relaxed text-foreground"
          >
            {t('home.ideaGate.clarify.stillUnsure')}
          </p>
        ) : null}

        <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
          <Button
            type="submit"
            size="lg"
            className="sm:flex-1"
            disabled={checking}
          >
            {t('home.ideaGate.clarify.submit')}
            <ArrowUpRight
              aria-hidden="true"
              className="size-4 rtl:-scale-x-100"
            />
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
      </form>

      <div className="mt-4 flex flex-col gap-2 border-t border-line pt-4 text-xs leading-relaxed text-muted-foreground sm:flex-row sm:items-start sm:justify-between">
        <p className="flex items-start gap-2">
          <Info
            aria-hidden="true"
            className="mt-0.5 size-3.5 shrink-0 text-accent-text"
          />
          <span>{t('home.ideaGate.preview.disclaimer')}</span>
        </p>
        <Link
          to={briefHref}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-button font-medium text-accent-text transition-colors duration-150 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
        >
          {t('home.ideaGate.clarify.openBrief')}
          <ArrowUpRight
            aria-hidden="true"
            className="size-3.5 rtl:-scale-x-100"
          />
        </Link>
      </div>
    </div>
  )
}
