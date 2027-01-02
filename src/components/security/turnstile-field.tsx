import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { createErrorReference, logClientError } from '@/lib/errors'
import {
  classifyTurnstileError,
  turnstileErrorMessage,
  type TurnstileErrorReason,
} from '@/lib/turnstile'
import { cn } from '@/lib/utils'

export type { TurnstileErrorReason }

type TurnstileSize = 'normal' | 'compact' | 'flexible'

type TurnstileTheme = 'light' | 'dark' | 'auto'

interface TurnstileOptions {
  sitekey: string
  callback: (token: string) => void
  'expired-callback': () => void
  'error-callback': () => void
  theme: TurnstileTheme
  size: TurnstileSize
}

interface TurnstileApi {
  render: (container: HTMLElement, options: TurnstileOptions) => string
  remove: (widgetId: string) => void
}

declare global {
  interface Window {
    turnstile?: TurnstileApi
  }
}

let scriptPromise: Promise<void> | null = null

function loadTurnstileScript(): Promise<void> {
  if (window.turnstile) return Promise.resolve()
  if (scriptPromise) return scriptPromise

  scriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    script.async = true
    script.defer = true
    const timeoutId = window.setTimeout(() => {
      scriptPromise = null
      script.remove()
      reject(new Error('Turnstile timed out while loading.'))
    }, 10_000)
    script.onload = () => {
      window.clearTimeout(timeoutId)
      resolve()
    }
    script.onerror = () => {
      window.clearTimeout(timeoutId)
      scriptPromise = null
      script.remove()
      reject(new Error('Turnstile could not be loaded.'))
    }
    document.head.appendChild(script)
  })

  return scriptPromise
}

interface TurnstileFieldProps {
  onToken: (token: string) => void
  onError?: (reason: TurnstileErrorReason) => void
  className?: string
  size?: TurnstileSize
  notice?: string
  onRetry?: () => void
  /** Let a parent surface one consolidated error and retry action instead. */
  hideInlineError?: boolean
}

type ErrorState = { message: string; reference: string; reason: TurnstileErrorReason }

export function TurnstileField({
  onToken,
  onError,
  className,
  size = 'normal',
  notice,
  onRetry,
  hideInlineError = false,
}: TurnstileFieldProps) {
  const { t } = useTranslation()
  const frameRef = useRef<HTMLDivElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const widgetIdRef = useRef<string | null>(null)
  const onTokenRef = useRef(onToken)
  const onErrorRef = useRef(onError)
  const referenceRef = useRef(createErrorReference())
  const [error, setError] = useState<ErrorState | null>(null)
  const [retryKey, setRetryKey] = useState(0)
  const [narrow, setNarrow] = useState(false)
  const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY?.trim()
  const callerCompact = size === 'compact'
  const effectiveSize: TurnstileSize = callerCompact || narrow ? 'compact' : size
  const displayError = !hideInlineError
    ? (error?.message ?? (notice?.trim() ? notice : null))
    : null
  // Hide the Cloudflare widget on any failure so its built-in "Invalid sitekey"
  // box never duplicates the single consolidated message.
  const hideWidget = Boolean(error) || Boolean(displayError)

  useEffect(() => {
    onTokenRef.current = onToken
    onErrorRef.current = onError
  }, [onToken, onError])

  useEffect(() => {
    if (callerCompact || typeof ResizeObserver === 'undefined') return undefined
    const frame = frameRef.current
    if (!frame) return undefined
    const observer = new ResizeObserver(([entry]) => {
      // Normal/flexible widgets need at least 300px; use official compact size below that.
      setNarrow(entry.contentRect.width < 300)
    })
    observer.observe(frame)
    return () => observer.disconnect()
  }, [callerCompact])

  useEffect(() => {
    const container = containerRef.current

    if (!siteKey) {
      const reference = referenceRef.current
      const reason: TurnstileErrorReason = 'missing'
      const message = turnstileErrorMessage(reason, t)
      console.warn('[security] Turnstile is not configured.', { reference })
      void logClientError(new Error('Turnstile site key is missing.'), reference)
      setError({ message, reference, reason })
      onTokenRef.current('')
      onErrorRef.current?.(reason)
      return
    }

    let cancelled = false

    loadTurnstileScript()
      .then(() => {
        if (cancelled || !container || !window.turnstile) return
        container.innerHTML = ''
        widgetIdRef.current = window.turnstile.render(container, {
          sitekey: siteKey,
          callback: (token) => {
            setError(null)
            onTokenRef.current(token)
          },
          'expired-callback': () => {
            setError(null)
            onTokenRef.current('')
          },
          'error-callback': () => {
            const reference = createErrorReference()
            referenceRef.current = reference
            const reason = classifyTurnstileError(siteKey, false)
            console.warn('[security] Turnstile failed to verify.', { reference, reason })
            void logClientError(new Error('Turnstile failed to verify the challenge.'), reference)
            const message = turnstileErrorMessage(reason, t)
            setError({ message, reference, reason })
            onTokenRef.current('')
            onErrorRef.current?.(reason)
          },
          // Official Turnstile options only; Managed Mode stays enabled by default.
          theme: 'dark',
          size: effectiveSize,
        })
      })
      .catch((loadError: unknown) => {
        if (cancelled) return
        const reference = referenceRef.current
        const reason: TurnstileErrorReason = 'load'
        console.warn('[security] Turnstile could not load.', { reference, error: loadError })
        void logClientError(
          loadError instanceof Error ? loadError : new Error('Turnstile script could not load.'),
          reference,
        )
        const message = turnstileErrorMessage(reason, t)
        setError({ message, reference, reason })
        onTokenRef.current('')
        onErrorRef.current?.(reason)
      })

    return () => {
      cancelled = true
      const widgetId = widgetIdRef.current
      if (widgetId && window.turnstile) {
        window.turnstile.remove(widgetId)
      }
      widgetIdRef.current = null
      if (container) {
        container.innerHTML = ''
      }
    }
  }, [retryKey, siteKey, effectiveSize, t])

  function retry(): void {
    referenceRef.current = createErrorReference()
    setError(null)
    onTokenRef.current('')
    setRetryKey((value) => value + 1)
    onRetry?.()
  }

  // When the parent owns the single consolidated message + retry, the widget
  // frame must never linger as an empty box after a failure.
  if (hideInlineError && error) return null

  if (!siteKey) {
    if (hideInlineError) return null
    return (
      <div role="status" className={`rounded-card border border-line bg-background p-3 text-sm ${className ?? ''}`}>
        <p className="text-muted-foreground">{error?.message ?? t('security.turnstileUnavailable')}</p>
      </div>
    )
  }

  if (callerCompact) {
    return (
      <div className={cn('flex min-h-9 items-center justify-center', className)}>
        <div
          ref={containerRef}
          className={cn('min-h-9', hideWidget && 'hidden')}
        />
        {displayError ? (
          <div role="alert" className="flex min-h-9 flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-sm">
            <span className="font-medium text-accent-text">{displayError}</span>
            <button
              type="button"
              onClick={retry}
              className="rounded-button font-semibold text-foreground underline decoration-accent-text/50 underline-offset-4 transition-colors duration-200 hover:text-accent-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              {t('security.retryVerification')}
            </button>
          </div>
        ) : null}
      </div>
    )
  }

  return (
    <div
      ref={frameRef}
      className={cn(
        'w-full rounded-button border border-line bg-background px-0 py-1 transition-colors duration-200 focus-within:ring-2 focus-within:ring-ring/50 sm:p-2',
        displayError && 'border-ring/40',
        className,
      )}
    >
      <div className={cn('flex w-full items-center justify-center overflow-x-auto', effectiveSize === 'compact' ? 'min-h-[140px]' : 'min-h-[65px]')}>
        <div
          ref={containerRef}
          className={cn(
            'shrink-0',
            effectiveSize === 'compact' ? 'min-h-[140px] w-[150px]' : 'min-h-[65px] w-[300px]',
            hideWidget && 'hidden',
          )}
        />
        {displayError ? (
          <div
            role="alert"
            className="flex min-h-[65px] w-full flex-wrap items-center justify-center gap-x-2 gap-y-1 px-2 py-1 text-center text-sm"
          >
            <span className="font-medium text-accent-text">{displayError}</span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-auto px-1 py-0.5 text-xs"
              onClick={retry}
            >
              {t('security.retryVerification')}
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  )
}
