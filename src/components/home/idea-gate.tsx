import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useMutation } from '@tanstack/react-query'
import { CornerDownLeft, PenLine } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'
import { toast } from 'sonner'

import { IdeaPreview } from '@/components/home/idea-preview'
import { TurnstileField } from '@/components/security/turnstile-field'
import { MagneticButton } from '@/components/ui/magnetic-button'
import {
  resolveIdeaCategory,
  type IdeaCategoryMatch,
  type KnownIdeaCategoryId,
} from '@/lib/idea-templates'
import {
  getProjectRequestFormTicket,
  saveIdeaSubmission,
} from '@/lib/supabase/submissions'
import { cn } from '@/lib/utils'
import { getFunctionErrorCode, messageKeyForFunctionError } from '@/lib/functions-error'

const EASE = [0.22, 1, 0.36, 1] as const
const IDEA_SCHEMA = z.string().trim().min(1).max(140)
const LAST_SUBMIT_KEY = 'arcorbit-idea-submission-last-submit'

interface IdeaGateProps {
  onIdeaChange?: (idea: string) => void
}

export function IdeaGate({ onIdeaChange }: IdeaGateProps) {
  const { t } = useTranslation()
  const shouldReduceMotion = useReducedMotion()

  const [idea, setIdea] = useState('')
  const [submitted, setSubmitted] = useState<string | null>(null)
  const [match, setMatch] = useState<IdeaCategoryMatch | null>(null)
  const [error, setError] = useState(false)
  const [gateNotice, setGateNotice] = useState('')
  const [turnstileToken, setTurnstileToken] = useState('')
  const [formTicket, setFormTicket] = useState('')
  const [captchaKey, setCaptchaKey] = useState(0)
  const [session, setSession] = useState(0)
  const turnstileConfigured = Boolean(import.meta.env.VITE_TURNSTILE_SITE_KEY?.trim())

  const inputRef = useRef<HTMLInputElement>(null)
  const previewRef = useRef<HTMLDivElement>(null)
  const startedAt = useRef(0)
  const handleToken = useCallback((token: string) => {
    setTurnstileToken(token)
    if (token) setGateNotice('')
  }, [])
  const handleCaptchaError = useCallback(() => {
    setTurnstileToken('')
  }, [])

  useEffect(() => {
    startedAt.current = Date.now()
    if (!turnstileConfigured) return undefined
    let active = true
    void getProjectRequestFormTicket()
      .then((ticket) => {
        if (active) setFormTicket(ticket)
      })
      .catch(() => {
        if (active) setGateNotice(t('security.turnstileFailed'))
      })
    return () => {
      active = false
    }
  }, [captchaKey, t, turnstileConfigured])

  const submission = useMutation({
    mutationFn: async ({
      value,
      selectedTemplate,
      token,
      ticket,
    }: {
      value: string
      selectedTemplate: KnownIdeaCategoryId | null
      token: string
      ticket: string
    }) => {
      return saveIdeaSubmission(value, selectedTemplate, token, ticket)
    },
  })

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

    if (trimmed.length === 0 || submission.isPending) {
      if (trimmed.length === 0) {
        setError(true)
        inputRef.current?.focus()
      }
      return
    }

    if (!turnstileToken) return
    if (!formTicket) {
      setGateNotice(t('security.turnstileFailed'))
      return
    }
    if (Date.now() - startedAt.current < 3000) {
      setGateNotice(t('security.waitBeforeSubmit'))
      return
    }
    let lastSubmit = 0
    try {
      lastSubmit = Number(window.sessionStorage.getItem(LAST_SUBMIT_KEY) ?? 0)
    } catch {
      lastSubmit = 0
    }
    if (Date.now() - lastSubmit < 30_000) {
      setGateNotice(t('security.throttle'))
      return
    }

    setError(false)
    setGateNotice('')
    setIdea(trimmed)
    const categoryMatch = await resolveIdeaCategory(trimmed)
    setMatch(categoryMatch)
    submission.reset()
    try {
      const requestReference = await submission.mutateAsync({
        value: trimmed,
        selectedTemplate: categoryMatch.confident ? categoryMatch.category : null,
        token: turnstileToken,
        ticket: formTicket,
      })
      toast.success(t('notifications.requestSent', { reference: requestReference }))
    } catch (error) {
      const code = await getFunctionErrorCode(error)
      const message = t(messageKeyForFunctionError(code))
      setGateNotice(message)
      toast.error(message)
      setTurnstileToken('')
      setFormTicket('')
      setCaptchaKey((current) => current + 1)
      return
    }
    try {
      window.sessionStorage.setItem(LAST_SUBMIT_KEY, String(Date.now()))
    } catch {
      // Session storage is optional; the server also enforces a rate limit.
    }
    setSubmitted(trimmed)
    setSession((current) => current + 1)
    setTurnstileToken('')
    setFormTicket('')
    setCaptchaKey((current) => current + 1)
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    void openGate(idea)
  }

  function resetGate(): void {
    setSubmitted(null)
    setMatch(null)
    setIdea('')
    onIdeaChange?.('')
    setError(false)
    submission.reset()
    window.requestAnimationFrame(() => inputRef.current?.focus())
  }

  function retryVerification(): void {
    setGateNotice('')
    setError(false)
    setTurnstileToken('')
    setFormTicket('')
    submission.reset()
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
          'rounded-card border bg-card/95 shadow-[0_22px_60px_-32px_rgba(76,29,149,0.3)] transition-colors duration-200 focus-within:border-accent-text/60 focus-within:ring-2 focus-within:ring-ring/30 dark:shadow-[0_24px_90px_-36px_rgba(124,58,237,0.6)]',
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
                  error ? 'idea-error idea-hint' : 'idea-hint'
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
              disabled={submission.isPending}
            >
              {submission.isPending
                ? t('content.saving')
                : t('home.ideaGate.submit')}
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
      </div>

      <div
        className={cn(
          'mt-3 flex flex-col items-center gap-1.5 px-1 text-center text-xs',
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
          ) : !verificationNotice && submission.isError ? (
            <p role="alert" className="font-medium text-accent-text">
              {t('content.submitError')}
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
              onReset={resetGate}
            />
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}
