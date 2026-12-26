import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { CornerDownLeft, PenLine } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'

import { IdeaPreview } from '@/components/home/idea-preview'
import { TurnstileField } from '@/components/security/turnstile-field'
import { MagneticButton } from '@/components/ui/magnetic-button'
import {
  matchIdeaCategory,
  resolveIdeaCategory,
  type IdeaCategoryMatch,
} from '@/lib/idea-templates'
import { clearPreviewSession, readPreviewSession } from '@/lib/preview-session'
import { cn } from '@/lib/utils'

const EASE = [0.22, 1, 0.36, 1] as const
const IDEA_SCHEMA = z.string().trim().min(1).max(140)

interface IdeaGateProps {
  onIdeaChange?: (idea: string) => void
}

export function IdeaGate({ onIdeaChange }: IdeaGateProps) {
  const { t } = useTranslation()
  const shouldReduceMotion = useReducedMotion()

  const [initialSession] = useState(() => readPreviewSession())
  const [idea, setIdea] = useState(initialSession?.idea ?? '')
  const [submitted, setSubmitted] = useState<string | null>(initialSession?.idea ?? null)
  const [match, setMatch] = useState<IdeaCategoryMatch | null>(
    initialSession ? matchIdeaCategory(initialSession.idea) : null,
  )
  const [error, setError] = useState(false)
  const [gateNotice, setGateNotice] = useState('')
  const [turnstileToken, setTurnstileToken] = useState('')
  const [captchaKey, setCaptchaKey] = useState(0)
  const [session, setSession] = useState(0)

  const inputRef = useRef<HTMLInputElement>(null)
  const previewRef = useRef<HTMLDivElement>(null)
  const handleToken = useCallback((token: string) => {
    setTurnstileToken(token)
    if (token) setGateNotice('')
  }, [])
  const handleCaptchaError = useCallback(() => {
    setTurnstileToken('')
  }, [])
  const refreshTurnstile = useCallback(() => {
    setTurnstileToken('')
    setCaptchaKey((current) => current + 1)
  }, [])

  useEffect(() => {
    if (!initialSession) return undefined
    const frame = window.requestAnimationFrame(() => onIdeaChange?.(initialSession.idea))
    return () => window.cancelAnimationFrame(frame)
  }, [initialSession, onIdeaChange])

  useEffect(() => {
    if (window.location.hash !== '#idea-gate') {
      return undefined
    }

    const timer = window.setTimeout(() => {
      document.getElementById('idea-gate')?.scrollIntoView({
        behavior: shouldReduceMotion ? 'auto' : 'smooth',
        block: 'center',
      })
      inputRef.current?.focus({ preventScroll: true })
    }, 180)

    return () => window.clearTimeout(timer)
  }, [shouldReduceMotion])

  const isOpen = submitted !== null

  useEffect(() => {
    if (submitted === null) {
      return undefined
    }

    const timer = window.setTimeout(() => {
      previewRef.current?.scrollIntoView({
        behavior: shouldReduceMotion ? 'auto' : 'smooth',
        block: 'nearest',
      })
    }, 180)

    return () => window.clearTimeout(timer)
  }, [submitted, shouldReduceMotion])

  async function openGate(value: string): Promise<void> {
    const parsedIdea = IDEA_SCHEMA.safeParse(value)
    const trimmed = parsedIdea.success ? parsedIdea.data : ''

    if (trimmed.length === 0) {
      setError(true)
      inputRef.current?.focus()
      return
    }
    if (!turnstileToken) {
      setGateNotice(t('security.turnstileFailed'))
      return
    }

    setError(false)
    setGateNotice('')
    setIdea(trimmed)
    onIdeaChange?.(trimmed)
    const categoryMatch = await resolveIdeaCategory(trimmed)
    setMatch(categoryMatch)
    setSubmitted(trimmed)
    setSession((current) => current + 1)
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    void openGate(idea)
  }

  function resetGate(): void {
    clearPreviewSession()
    setSubmitted(null)
    setMatch(null)
    setIdea('')
    onIdeaChange?.('')
    setError(false)
    setGateNotice('')
    setTurnstileToken('')
    setCaptchaKey((current) => current + 1)
    window.requestAnimationFrame(() => inputRef.current?.focus())
  }

  function retryVerification(): void {
    setGateNotice('')
    setError(false)
    setTurnstileToken('')
    setCaptchaKey((current) => current + 1)
  }

  const verificationNotice =
    gateNotice === t('security.turnstileFailed') ? gateNotice : ''

  return (
    <div
      id="idea-gate"
      data-cursor-native
      className={cn(
        'mx-auto mt-10 w-full scroll-mt-24 sm:mt-14',
        isOpen ? 'max-w-5xl' : 'max-w-2xl',
      )}
    >
      <p aria-live="polite" className="sr-only">
        {isOpen ? t('home.ideaGate.preview.eyebrow') : ''}
      </p>

      <div
        className={cn(
          'rounded-card border bg-card transition-colors duration-200 focus-within:border-accent-text/60 focus-within:ring-2 focus-within:ring-ring/30',
          isOpen ? 'mx-auto max-w-2xl border-gate-violet/40' : 'border-line',
        )}
      >
        <form onSubmit={handleSubmit} noValidate>
          <div className="flex flex-col gap-2 p-1.5 sm:flex-row sm:items-stretch sm:gap-0 sm:p-2">
            <div className="relative min-w-0 flex-1">
              <label htmlFor="idea-input" className="sr-only">
                {t('home.ideaGate.inputLabel')}
              </label>
              <PenLine
                aria-hidden="true"
                className="pointer-events-none absolute start-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground"
              />
              <input
                ref={inputRef}
                id="idea-input"
                dir="auto"
                value={idea}
                onChange={(event) => {
                  setIdea(event.target.value)
                  onIdeaChange?.(event.target.value)
                  if (error) {
                    setError(false)
                  }
                }}
                placeholder={t('home.ideaGate.inputPlaceholder')}
                aria-invalid={error || undefined}
                aria-describedby={
                  error ? 'idea-error idea-hint idea-privacy' : 'idea-privacy'
                }
                aria-label={t('home.ideaGate.inputLabel')}
                autoComplete="off"
                spellCheck={false}
                enterKeyHint="go"
                maxLength={140}
                className="h-13 w-full rounded-button bg-transparent ps-11 pe-4 text-base font-medium text-foreground caret-accent-text placeholder:text-muted-foreground focus:outline-none sm:h-14 sm:text-lg"
              />
            </div>

            <MagneticButton
              type="submit"
              size="lg"
              className="h-13 w-full px-5 sm:h-14 sm:w-auto sm:px-7"
              wrapperClassName="w-full sm:w-auto sm:shrink-0"
            >
              {t('home.ideaGate.submit')}
              <CornerDownLeft
                aria-hidden="true"
                className="size-4 rtl:-scale-x-100"
              />
            </MagneticButton>
          </div>
          <div className="sr-only" aria-hidden="true">
            <label htmlFor="idea-company-website">{t('security.companyWebsite')}</label>
            <input
              id="idea-company-website"
              name="companyWebsite"
              tabIndex={-1}
              autoComplete="off"
            />
          </div>
        </form>
        <div className="px-4 pb-3 sm:px-5">
          <p
            id="idea-privacy"
            className="text-sm leading-relaxed text-muted-foreground"
          >
            {t('home.ideaGate.preview.privacyNote')}
          </p>
        </div>
      </div>

      <div
        className={cn(
          'mt-3 flex flex-col items-center gap-1.5 px-1 text-center text-sm',
          isOpen && 'mx-auto max-w-2xl',
        )}
      >
        <div className="flex min-h-4 flex-wrap items-center justify-center gap-x-3 gap-y-1">
          <p id="idea-hint" className="text-muted-foreground">
            {t('home.ideaGate.submitHint')}
          </p>
          {error ? (
            <p
              id="idea-error"
              role="alert"
              className="font-medium text-accent-text"
            >
              {t('home.ideaGate.error')}
            </p>
          ) : !verificationNotice && gateNotice ? (
            <p role="alert" className="font-medium text-accent-text">
              {gateNotice}
            </p>
          ) : null}
        </div>
        <div className="flex min-h-9 w-full items-center justify-center">
          <TurnstileField
            key={captchaKey}
            size="compact"
            notice={verificationNotice}
            onRetry={retryVerification}
            onToken={handleToken}
            onError={handleCaptchaError}
          />
        </div>
      </div>

      <AnimatePresence mode="wait">
        {isOpen && match !== null && submitted !== null ? (
          <motion.div
            key={`${session}-${match.category}`}
            ref={previewRef}
            initial={
              shouldReduceMotion ? false : { opacity: 0, y: -18, scale: 0.97 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              shouldReduceMotion
                ? undefined
                : { opacity: 0, y: -12, scale: 0.98 }
            }
            transition={{ duration: 0.5, ease: EASE }}
            className="relative mt-6 sm:mt-8"
          >
            <IdeaPreview
              idea={submitted}
              category={match.category}
              turnstileToken={turnstileToken}
              onReset={resetGate}
              onRefreshTurnstile={refreshTurnstile}
            />
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}
