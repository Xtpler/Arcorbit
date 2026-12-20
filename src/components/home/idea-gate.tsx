import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useMutation } from '@tanstack/react-query'
import { CornerDownLeft, PenLine } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'
import { toast } from 'sonner'

import { GateCore } from '@/components/home/gate-core'
import { IdeaPreview } from '@/components/home/idea-preview'
import { TurnstileField } from '@/components/security/turnstile-field'
import { MagneticButton } from '@/components/ui/magnetic-button'
import { toTextArray } from '@/lib/i18n-values'
import {
  matchIdeaTemplate,
  type IdeaTemplateId,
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

export function IdeaGate() {
  const { t } = useTranslation()
  const shouldReduceMotion = useReducedMotion()

  const [idea, setIdea] = useState('')
  const [submitted, setSubmitted] = useState<string | null>(null)
  const [template, setTemplate] = useState<IdeaTemplateId | null>(null)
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
      selectedTemplate: IdeaTemplateId | null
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

  const examples = toTextArray(
    t('home.ideaGate.examples', { returnObjects: true }),
  )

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
    const matchedTemplate = matchIdeaTemplate(trimmed)
    setTemplate(matchedTemplate)
    submission.reset()
    try {
      const requestReference = await submission.mutateAsync({
        value: trimmed,
        selectedTemplate: matchedTemplate,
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

  function tryExample(value: string): void {
    void openGate(value)
  }

  function resetGate(): void {
    setSubmitted(null)
    setTemplate(null)
    setIdea('')
    setError(false)
    submission.reset()
    window.requestAnimationFrame(() => inputRef.current?.focus())
  }

  return (
    <div
      id="idea-gate"
      className="mx-auto mt-8 w-full max-w-2xl scroll-mt-24 sm:mt-10"
    >
      <p aria-live="polite" className="sr-only">
        {isOpen ? t('home.ideaGate.preview.eyebrow') : ''}
      </p>

      <div className="relative">
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 -top-8 bottom-0 origin-bottom sm:-top-10"
          animate={
            shouldReduceMotion
              ? undefined
              : { opacity: isOpen ? 1 : 0.75, scale: isOpen ? 1.01 : 1 }
          }
          transition={{ duration: 0.7, ease: EASE }}
        >
          <motion.svg
            viewBox="0 0 640 360"
            preserveAspectRatio="none"
            className="absolute inset-0 size-full"
            fill="none"
          >
            <motion.path
              d="M60 360V190C60 92 158 24 320 24s260 68 260 166v170"
              stroke="var(--color-gate-violet)"
              strokeWidth="1.5"
              initial={shouldReduceMotion ? false : { pathLength: 0 }}
              animate={{ pathLength: 1, opacity: isOpen ? 0.28 : 0.5 }}
              transition={{
                pathLength: { duration: shouldReduceMotion ? 0 : 1.4, ease: 'easeOut' },
                opacity: { duration: shouldReduceMotion ? 0.18 : 0.4 },
              }}
            />
            <motion.path
              d="M110 360V198C110 118 188 64 320 64s210 54 210 134v162"
              stroke="var(--color-cyan)"
              strokeWidth="1"
              initial={shouldReduceMotion ? false : { pathLength: 0 }}
              animate={{ pathLength: 1, opacity: isOpen ? 0.16 : 0.26 }}
              transition={{
                pathLength: { duration: shouldReduceMotion ? 0 : 1.4, delay: shouldReduceMotion ? 0 : 0.12, ease: 'easeOut' },
                opacity: { duration: shouldReduceMotion ? 0.18 : 0.4 },
              }}
            />
          </motion.svg>
          <div className="absolute inset-x-[18%] top-10 h-24 rounded-full bg-gate-violet/10 blur-3xl" />
          <motion.div
            className="absolute inset-x-8 top-6 bottom-6 rounded-t-[10rem] bg-gate-violet/[0.04] sm:rounded-t-[13rem]"
            animate={shouldReduceMotion ? undefined : { opacity: isOpen ? 1 : 0.4 }}
            transition={{ duration: 0.7, ease: EASE }}
          />
        </motion.div>

        <div className="relative flex flex-col items-center">
          <GateCore active={isOpen} className="relative z-10 w-28 sm:w-32" />

          <div className="relative z-10 mt-1 w-full">
            <p className="mb-2 text-center text-xs font-medium tracking-[0.18em] text-muted-foreground uppercase">
              {t('home.ideaGate.gateLabel')}
            </p>
            <div
              className={cn(
                'rounded-button border bg-card/95 transition-colors duration-200 focus-within:border-glow/60 focus-within:ring-2 focus-within:ring-ring/30',
                isOpen ? 'border-gate-violet/40' : 'border-line',
              )}
            >
              <form onSubmit={handleSubmit} noValidate>
                <div className="flex flex-col gap-2 p-1.5 sm:flex-row sm:items-stretch sm:gap-0">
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
                      className="h-12 w-full rounded-button bg-transparent ps-11 pe-4 text-base font-medium text-foreground caret-cyan placeholder:text-muted-foreground focus:outline-none sm:h-13"
                    />
                  </div>

                  <MagneticButton
                    type="submit"
                    size="lg"
                    className="h-12 w-full px-5 sm:h-13 sm:w-auto sm:rounded-[0.7rem]"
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
                <div className="px-3 pb-3">
                  <div
                    className="sr-only"
                    aria-hidden="true"
                  >
                    <label htmlFor="idea-company-website">{t('security.companyWebsite')}</label>
                    <input
                      id="idea-company-website"
                      name="companyWebsite"
                      tabIndex={-1}
                      autoComplete="off"
                    />
                  </div>
                  <TurnstileField
                    key={captchaKey}
                    onToken={handleToken}
                    onError={handleCaptchaError}
                  />
                </div>
              </form>
            </div>

            <div className="mt-2 flex min-h-4 flex-wrap items-center justify-between gap-x-3 gap-y-1 px-1 text-xs">
              <p id="idea-hint" className="text-muted-foreground">
                {t('home.ideaGate.submitHint')}
              </p>
              {error ? (
                <p
                  id="idea-error"
                  role="alert"
                  className="font-medium text-glow"
                >
                  {t('home.ideaGate.error')}
                </p>
              ) : gateNotice ? (
                <p role="alert" className="font-medium text-glow">
                  {gateNotice}
                </p>
              ) : submission.isError ? (
                <p role="alert" className="font-medium text-glow">
                  {t('content.submitError')}
                </p>
              ) : null}
            </div>
          </div>

          <div className="relative z-10 mt-5 w-full">
            <p className="text-center text-xs font-medium text-muted-foreground">
              {t('home.ideaGate.examplesLabel')}
            </p>
            <div className="mt-3 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:justify-center">
              {examples.map((example) => (
                <button
                  key={example}
                  type="button"
                  dir="auto"
                  onClick={() => tryExample(example)}
                  className="inline-flex shrink-0 items-center rounded-button border border-line px-3.5 py-2 text-xs font-medium text-muted-foreground transition-colors duration-200 hover:border-line-strong hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                >
                  {example}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {isOpen && template !== null && submitted !== null ? (
          <motion.div
            key={`${session}-${template}`}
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
              template={template}
              onReset={resetGate}
            />
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}
