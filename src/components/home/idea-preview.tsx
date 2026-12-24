import { ArrowUpRight, Check, Monitor, RotateCcw, Smartphone, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

import { PreviewSurface, type PreviewSurfaceFiles } from '@/components/builder/preview-surface'
import { IdeaClarify } from '@/components/home/idea-clarify'
import { Button } from '@/components/ui/button'
import { useLanguage } from '@/hooks/use-language'
import { getFunctionErrorCode } from '@/lib/functions-error'
import {
  sanitizeIdeaDisplay,
  type IdeaCategoryId,
} from '@/lib/idea-templates'
import {
  createPublicPreview,
  fetchPreviewQuota,
  getPreviewVersionFiles,
  type PublicPreview,
} from '@/lib/supabase/previews'
import { cn } from '@/lib/utils'

interface IdeaPreviewProps {
  idea: string
  category: IdeaCategoryId
  turnstileToken: string
  onReset: () => void
  onRefreshTurnstile: () => void
}

type PreviewStatus = 'idle' | 'generating' | 'success' | 'error'
type ErrorKind =
  | 'generic'
  | 'rate_limit'
  | 'provider_unavailable'
  | 'timeout'
  | 'origin'
  | 'unauthorized'
type DeviceMode = 'desktop' | 'mobile'

const featureIndexes = [0, 1, 2] as const
const STEP_KEYS = ['analyze', 'structure', 'pages'] as const
const RETRY_COOLDOWN_MS = 10_000

export function IdeaPreview({
  idea,
  category,
  turnstileToken,
  onReset,
  onRefreshTurnstile,
}: IdeaPreviewProps) {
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

  return (
    <GeneratedPreview
      idea={resolvedIdea}
      category={resolvedCategory}
      turnstileToken={turnstileToken}
      onReset={onReset}
      onRefreshTurnstile={onRefreshTurnstile}
    />
  )
}

interface GeneratedPreviewProps {
  idea: string
  category: Exclude<IdeaCategoryId, 'other'>
  turnstileToken: string
  onReset: () => void
  onRefreshTurnstile: () => void
}

function GeneratedPreview({
  idea,
  category,
  turnstileToken,
  onReset,
  onRefreshTurnstile,
}: GeneratedPreviewProps) {
  const { t } = useTranslation()
  const { language } = useLanguage()
  const [status, setStatus] = useState<PreviewStatus>('idle')
  const [errorKind, setErrorKind] = useState<ErrorKind>('generic')
  const [preview, setPreview] = useState<PublicPreview | null>(null)
  const [remaining, setRemaining] = useState<number | null>(null)
  const [stepIndex, setStepIndex] = useState(0)
  const [device, setDevice] = useState<DeviceMode>('desktop')
  const [fullscreen, setFullscreen] = useState(false)
  const [retryUntil, setRetryUntil] = useState(0)
  const [now, setNow] = useState(() => Date.now())
  const [tokenNotice, setTokenNotice] = useState(false)
  const abortRef = useRef<AbortController | null>(null)

  const displayIdea = sanitizeIdeaDisplay(idea)
  const startHref = `/start?idea=${encodeURIComponent(idea)}`
  const startWithPreviewHref = preview
    ? `${startHref}&preview=${encodeURIComponent(preview.id)}`
    : startHref

  useEffect(() => {
    let active = true
    void fetchPreviewQuota()
      .then((quota) => {
        if (!active) return
        const count = typeof quota.remainingToday === 'number'
          ? quota.remainingToday
          : quota.remaining
        if (typeof count === 'number') setRemaining(Math.max(0, Math.floor(count)))
      })
      .catch(() => {
        // The quota indicator is optional; generation still returns the remaining count.
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    return () => {
      abortRef.current?.abort()
    }
  }, [])

  useEffect(() => {
    if (status !== 'error' || retryUntil <= Date.now()) return undefined
    const timer = window.setInterval(() => setNow(Date.now()), 500)
    return () => window.clearInterval(timer)
  }, [status, retryUntil])

  useEffect(() => {
    if (!fullscreen) return undefined
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setFullscreen(false)
    }
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', handleKey)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKey)
    }
  }, [fullscreen])

  const files: PreviewSurfaceFiles = useMemo(() => {
    if (!preview) return { html: '', css: '', js: '' }
    return getPreviewVersionFiles(preview)
  }, [preview])
  const previewLanguage = preview?.analysis.language === 'ar' ? 'ar' : 'en'
  const previewTitle = preview?.analysis.title || t('home.ideaGate.preview.title')
  const cooldownSeconds = status === 'error'
    ? Math.max(0, Math.ceil((retryUntil - now) / 1000))
    : 0
  const showTokenNotice = tokenNotice && !turnstileToken

  async function generate() {
    if (status === 'generating') return
    if (!turnstileToken) {
      setTokenNotice(true)
      return
    }
    setTokenNotice(false)
    const controller = new AbortController()
    abortRef.current = controller
    setStatus('generating')
    setErrorKind('generic')
    setStepIndex(0)
    setNow(Date.now())
    const stepTimer = window.setInterval(() => {
      setStepIndex((current) => Math.min(current + 1, STEP_KEYS.length - 1))
    }, 2500)
    try {
      const response = await createPublicPreview({
        idea,
        turnstileToken,
        locale: language,
        signal: controller.signal,
      })
      if (controller.signal.aborted) return
      setPreview(response.preview)
      const count = typeof response.remainingToday === 'number'
        ? response.remainingToday
        : response.remaining
      if (typeof count === 'number') setRemaining(Math.max(0, Math.floor(count)))
      setDevice('desktop')
      setStatus('success')
    } catch (error) {
      if (controller.signal.aborted) {
        setStatus('idle')
        return
      }
      const code = await getFunctionErrorCode(error)
      if (controller.signal.aborted) {
        setStatus('idle')
        return
      }
      if (code === 'rate_limited') {
        setErrorKind('rate_limit')
        setRemaining(0)
      } else if (code === 'provider_unavailable' || code === 'unavailable') {
        setErrorKind('provider_unavailable')
      } else if (code === 'generation_timeout') {
        setErrorKind('timeout')
      } else if (code === 'origin_not_allowed') {
        setErrorKind('origin')
      } else if (code === 'unauthorized') {
        setErrorKind('unauthorized')
      } else {
        setErrorKind('generic')
      }
      setRetryUntil(Date.now() + RETRY_COOLDOWN_MS)
      setNow(Date.now())
      setStatus('error')
    } finally {
      window.clearInterval(stepTimer)
      if (abortRef.current === controller) abortRef.current = null
      onRefreshTurnstile()
    }
  }

  function cancelGeneration() {
    abortRef.current?.abort()
    setStatus('idle')
    setStepIndex(0)
  }

  function retry() {
    if (cooldownSeconds > 0 || status === 'generating') return
    void generate()
  }

  const errorTitleKey = {
    rate_limit: 'home.ideaGate.preview.rateLimitTitle',
    provider_unavailable: 'home.ideaGate.preview.providerUnavailableTitle',
    timeout: 'home.ideaGate.preview.timeoutTitle',
    origin: 'home.ideaGate.preview.originTitle',
    unauthorized: 'home.ideaGate.preview.unauthorizedTitle',
    generic: 'home.ideaGate.preview.errorTitle',
  }[errorKind]
  const errorBodyKey = {
    rate_limit: 'home.ideaGate.preview.rateLimitBody',
    provider_unavailable: 'home.ideaGate.preview.providerUnavailableBody',
    timeout: 'home.ideaGate.preview.timeoutBody',
    origin: 'home.ideaGate.preview.originBody',
    unauthorized: 'home.ideaGate.preview.unauthorizedBody',
    generic: 'home.ideaGate.preview.errorBody',
  }[errorKind]

  const card = (
    <div className="rounded-none border-y border-line bg-card p-4 sm:rounded-card sm:border sm:p-6 -mx-4 sm:mx-0">
      <div>
        <span className="inline-flex items-center rounded-full border border-line bg-background px-3 py-1 text-sm font-medium text-accent-text">
          {t('home.ideaGate.preview.eyebrow')}
        </span>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {t('home.ideaGate.preview.disclaimer')}
        </p>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          {t('home.ideaGate.preview.privacyNote')}
        </p>
      </div>

      {status === 'idle' ? (
        <div className="mt-5">
          <div className="flex flex-wrap items-center gap-2">
            <span
              dir="auto"
              className="max-w-full rounded-full border border-line bg-background px-3.5 py-2 text-sm font-medium text-foreground [overflow-wrap:anywhere]"
            >
              {displayIdea}
            </span>
          </div>

          {remaining === 0 ? (
            <div
              role="status"
              className="mt-4 rounded-button border border-line bg-background p-4"
            >
              <p className="text-base font-semibold text-foreground">
                {t('home.ideaGate.preview.rateLimitTitle')}
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                {t('home.ideaGate.preview.rateLimitBody')}
              </p>
            </div>
          ) : null}

          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button
              type="button"
              size="lg"
              className="min-h-12 w-full sm:w-auto"
              onClick={() => void generate()}
              disabled={remaining === 0}
            >
              {t('home.ideaGate.preview.generateCta')}
            </Button>
            {remaining !== null ? (
              <p className="text-sm text-muted-foreground">
                {t('home.ideaGate.preview.remainingToday', { count: remaining })}
              </p>
            ) : null}
          </div>

          {showTokenNotice ? (
            <p role="alert" className="mt-3 text-sm font-medium text-accent-text">
              {t('security.turnstileFailed')}
            </p>
          ) : null}
        </div>
      ) : null}

      {status === 'generating' ? (
        <div className="mt-5" aria-live="polite">
          <p className="text-base font-semibold text-foreground">
            {t('home.ideaGate.preview.generatingTitle')}
          </p>
          <div className="mt-4 h-0.5 w-full overflow-hidden rounded-full bg-line">
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-500 ease-out motion-reduce:transition-none"
              style={{ width: `${((stepIndex + 1) / STEP_KEYS.length) * 100}%` }}
            />
          </div>
          <ol className="mt-4 space-y-3">
            {STEP_KEYS.map((key, index) => {
              const state = index < stepIndex ? 'done' : index === stepIndex ? 'active' : 'pending'
              return (
                <li
                  key={key}
                  aria-current={state === 'active' ? 'step' : undefined}
                  className={cn(
                    'flex items-center gap-3 text-sm',
                    state === 'pending' ? 'text-muted-foreground' : 'text-foreground',
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'flex size-6 shrink-0 items-center justify-center rounded-full border text-sm font-semibold',
                      state === 'done' && 'border-primary bg-primary text-primary-foreground',
                      state === 'active' && 'border-primary bg-primary/15 text-accent-text',
                      state === 'pending' && 'border-line bg-background text-muted-foreground',
                    )}
                  >
                    {state === 'done' ? <Check className="size-3.5" /> : index + 1}
                  </span>
                  <span className="font-medium">
                    {t(`home.ideaGate.preview.steps.${key}`)}
                  </span>
                </li>
              )
            })}
          </ol>
          <div className="mt-5">
            <Button
              type="button"
              variant="secondary"
              size="lg"
              onClick={cancelGeneration}
            >
              {t('home.ideaGate.preview.cancel')}
            </Button>
          </div>
        </div>
      ) : null}

      {status === 'success' && preview ? (
        <div className="mt-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold tracking-tight text-foreground">
              {previewTitle}
            </h2>
            <div
              role="group"
              aria-label={t('home.ideaGate.preview.deviceLabel')}
              className="grid w-full grid-cols-2 items-center gap-1 rounded-button border border-line bg-background p-1 sm:inline-flex sm:w-auto"
            >
              {([
                { id: 'desktop' as const, labelKey: 'home.ideaGate.preview.deviceDesktop', Icon: Monitor },
                { id: 'mobile' as const, labelKey: 'home.ideaGate.preview.deviceMobile', Icon: Smartphone },
              ]).map(({ id, labelKey, Icon }) => {
                const active = device === id
                const label = t(labelKey)
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={active}
                    aria-label={label}
                    onClick={() => setDevice(id)}
                    className={cn(
                      'inline-flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-button px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      active
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:bg-card hover:text-foreground',
                    )}
                  >
                    <Icon aria-hidden="true" className="size-4 shrink-0" />
                    {label}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="mt-3">
            <PreviewSurface
              key={`card-${preview.id}`}
              files={files}
              language={previewLanguage}
              title={t('home.ideaGate.preview.frameTitle', { title: previewTitle })}
              className={cn('w-full', device === 'mobile' && 'mx-auto max-w-[390px]')}
              frameClassName="h-[clamp(520px,66vh,78vh)]"
            />
          </div>

          <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">
            <Button
              type="button"
              variant="secondary"
              size="lg"
              className="w-full sm:w-auto"
              onClick={() => setFullscreen(true)}
            >
              <Monitor aria-hidden="true" className="size-4" />
              {t('home.ideaGate.preview.openFullscreen')}
            </Button>
            <Button asChild size="lg" className="w-full sm:w-auto sm:flex-1">
              <Link to={startWithPreviewHref}>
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
              className="w-full sm:w-auto"
              onClick={onReset}
            >
              <RotateCcw aria-hidden="true" className="size-4" />
              {t('home.ideaGate.preview.reset')}
            </Button>
          </div>

          <div className="mt-5 grid gap-4 border-t border-line pt-5 sm:grid-cols-[1.15fr_0.85fr]">
            <div className="min-w-0">
              <p className="text-sm font-medium text-muted-foreground">
                {t('home.ideaGate.preview.featuresLabel')}
              </p>
              <ul className="mt-2.5 flex flex-wrap gap-2">
                {featureIndexes.map((index) => (
                  <li
                    key={index}
                    className="rounded-full border border-line bg-background px-3 py-1.5 text-sm text-foreground"
                  >
                    {t(
                      `home.ideaGate.templates.${category}.features.${index}`,
                    )}
                  </li>
                ))}
              </ul>
            </div>

            <div className="min-w-0 rounded-button border border-line bg-background p-3.5">
              <p className="text-sm font-medium text-muted-foreground">
                {t('home.ideaGate.preview.timelineLabel')}
              </p>
              <p className="mt-1.5 text-sm font-semibold text-foreground">
                {t('home.ideaGate.preview.timelineValue')}
              </p>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                {t('home.ideaGate.preview.timelineNote')}
              </p>
            </div>
          </div>
        </div>
      ) : null}

      {status === 'error' ? (
        <div
          role="alert"
          className="mt-5 rounded-button border border-line bg-background p-4"
        >
          <h2 className="text-base font-semibold text-foreground">
            {t(errorTitleKey)}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
            {t(errorBodyKey)}
          </p>
          <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
            <Button
              type="button"
              size="lg"
              onClick={retry}
              disabled={cooldownSeconds > 0}
              aria-label={t('home.ideaGate.preview.retry')}
            >
              <RotateCcw aria-hidden="true" className="size-4" />
              {cooldownSeconds > 0
                ? t('home.ideaGate.preview.retryCooldown', { seconds: cooldownSeconds })
                : t('home.ideaGate.preview.retry')}
            </Button>
            <Button asChild variant="secondary" size="lg">
              <Link to={startHref}>
                {t('home.ideaGate.preview.startDirect')}
                <ArrowUpRight
                  aria-hidden="true"
                  className="size-4 rtl:-scale-x-100"
                />
              </Link>
            </Button>
          </div>
          {showTokenNotice ? (
            <p className="mt-3 text-sm font-medium text-accent-text">
              {t('security.turnstileFailed')}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  )

  return (
    <>
      {card}
      {fullscreen && status === 'success' && preview
        ? createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-label={t('home.ideaGate.preview.fullscreenTitle')}
              className="fixed inset-0 z-[90] flex flex-col gap-3 bg-background p-3 sm:p-5"
            >
              <div className="flex items-center justify-between gap-3">
                <h2 className="min-w-0 truncate text-base font-semibold text-foreground">
                  {t('home.ideaGate.preview.fullscreenTitle')}
                </h2>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setFullscreen(false)}
                  autoFocus
                >
                  <X aria-hidden="true" className="size-4" />
                  {t('home.ideaGate.preview.closeFullscreen')}
                </Button>
              </div>
              <div className="min-h-0 flex-1">
                <PreviewSurface
                  key={`fullscreen-${preview.id}`}
                  files={files}
                  language={previewLanguage}
                  title={t('home.ideaGate.preview.frameTitle', { title: previewTitle })}
                  className="h-full"
                  frameClassName="h-full"
                />
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  )
}
