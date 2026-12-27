import { Component, useEffect, useState, type ErrorInfo, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { createErrorReference, logClientError } from '@/lib/errors'

interface RouteErrorBoundaryProps {
  children: ReactNode
}

interface RouteErrorBoundaryState {
  error: Error | null
  refCode: string
}

const CHUNK_RELOAD_KEY = 'arcorbit-chunk-reload-at'

function isChunkLoadError(error: Error): boolean {
  return /failed to fetch dynamically imported module|chunkloaderror|loading chunk \d+ failed/i.test(
    error.message,
  )
}

export class RouteErrorBoundary extends Component<
  RouteErrorBoundaryProps,
  RouteErrorBoundaryState
> {
  state: RouteErrorBoundaryState = { error: null, refCode: '' }

  static getDerivedStateFromError(error: Error): RouteErrorBoundaryState {
    return { error, refCode: createErrorReference() }
  }

  componentDidCatch(error: Error, _errorInfo: ErrorInfo) {
    void logClientError(error, this.state.refCode).catch(() => undefined)
    if (!isChunkLoadError(error)) return

    try {
      const previousAttempt = Number(sessionStorage.getItem(CHUNK_RELOAD_KEY) ?? 0)
      if (Date.now() - previousAttempt > 30_000) {
        sessionStorage.setItem(CHUNK_RELOAD_KEY, String(Date.now()))
        window.location.reload()
      }
    } catch {
      window.location.reload()
    }
  }

  render() {
    if (this.state.error) {
      return (
        <FriendlyErrorScreen
          error={this.state.error}
          refCode={this.state.refCode}
          onRetry={() => this.setState({ error: null, refCode: '' })}
        />
      )
    }

    return this.props.children
  }
}

export function FriendlyErrorScreen({
  error,
  refCode,
  onRetry,
  status = '500',
}: {
  error?: Error | null
  refCode?: string
  onRetry?: () => void
  status?: '403' | '500' | 'maintenance'
}) {
  const { t } = useTranslation()
  const [generatedRefCode] = useState(createErrorReference)
  const displayedRefCode = refCode || generatedRefCode

  return (
    <main
      role="alert"
      className="flex min-h-dvh items-center justify-center bg-surface px-5 py-16 text-center text-foreground"
    >
      <section className="w-full max-w-xl">
        <svg
          aria-hidden="true"
          viewBox="0 0 160 120"
          className="mx-auto mb-7 h-28 w-36 text-ring"
          fill="none"
        >
          <path
            d="M25 112V67a55 55 0 0 1 110 0v45"
            stroke="currentColor"
            strokeOpacity=".5"
            strokeWidth="2"
          />
          <ellipse
            cx="80"
            cy="66"
            rx="72"
            ry="22"
            stroke="var(--accent)"
            strokeOpacity=".7"
            strokeWidth="1.5"
            transform="rotate(-18 80 66)"
          />
          <circle cx="80" cy="66" r="5" fill="var(--foreground)" />
        </svg>
        <p className="text-sm font-semibold text-ring">{t(`errors.${status}.eyebrow`)}</p>
        <h1 className="mt-3 text-3xl font-semibold">{t(`errors.${status}.title`)}</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          {t(`errors.${status}.description`)}
        </p>
        {error || status === '500' ? (
          <p className="mt-5 text-xs text-muted-foreground">
            {t('errors.reference', { refCode: displayedRefCode })}
          </p>
        ) : null}
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          {onRetry ? (
            <Button type="button" onClick={onRetry}>
              {t('errors.retry')}
            </Button>
          ) : null}
          <Button
            type="button"
            variant={onRetry ? 'secondary' : 'primary'}
            onClick={() => window.location.assign('/')}
          >
            {t('errors.home')}
          </Button>
        </div>
        {import.meta.env.DEV && error ? (
          <details className="mt-8 rounded-card border border-line bg-card p-4 text-start">
            <summary className="cursor-pointer text-sm font-medium">
              {t('errors.technicalDetails')}
            </summary>
            <pre className="mt-3 max-h-56 overflow-auto whitespace-pre-wrap break-words text-xs text-muted-foreground">
              {error.stack ?? `${error.name}: ${error.message}`}
            </pre>
          </details>
        ) : null}
      </section>
    </main>
  )
}

export function RouteLoadFailure() {
  return <FriendlyErrorScreen />
}

export function RouteLoadingFallback() {
  const { t } = useTranslation()
  const [timedOut, setTimedOut] = useState(false)

  useEffect(() => {
    const timeout = window.setTimeout(() => setTimedOut(true), 8000)
    return () => window.clearTimeout(timeout)
  }, [])

  if (timedOut) return <FriendlyErrorScreen />

  return (
    <main
      className="flex min-h-[65vh] items-center justify-center text-sm text-muted-foreground"
      role="status"
    >
      {t('a11y.loadingPage')}
    </main>
  )
}

export function StatusPage({
  status,
}: {
  status: '403' | '500' | 'maintenance'
}) {
  const { t } = useTranslation()
  useDocumentTitle(
    t(`errors.${status}.title`),
    t(`errors.${status}.description`),
    { noIndex: true },
  )

  return <FriendlyErrorScreen status={status} />
}
