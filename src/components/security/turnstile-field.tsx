import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { createErrorReference, logClientError } from '@/lib/errors'
import { cn } from '@/lib/utils'

type TurnstileSize = 'normal' | 'compact' | 'flexible'

interface TurnstileOptions {
  sitekey: string
  callback: (token: string) => void
  'expired-callback': () => void
  'error-callback': () => void
  theme: 'auto'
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
  onError?: () => void
  className?: string
  size?: TurnstileSize
  notice?: string
  onRetry?: () => void
}

type ErrorState = { message: string; reference: string }

export function TurnstileField({
  onToken,
  onError,
  className,
  size = 'normal',
  notice,
  onRetry,
}: TurnstileFieldProps) {
  const { t } = useTranslation()
  const containerRef = useRef<HTMLDivElement>(null)
  const widgetIdRef = useRef<string | null>(null)
  const onTokenRef = useRef(onToken)
  const onErrorRef = useRef(onError)
  const referenceRef = useRef(createErrorReference())
  const [error, setError] = useState<ErrorState | null>(null)
  const [retryKey, setRetryKey] = useState(0)
  const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY?.trim()
  const compact = size === 'compact'
  const displayError = error?.message ?? (notice?.trim() ? notice : null)

  onTokenRef.current = onToken
  onErrorRef.current = onError

  useEffect(() => {
    if (!siteKey) {
      const reference = referenceRef.current
      const message = import.meta.env.DEV
        ? t('security.turnstileMissingDev')
        : t('security.turnstileUnavailable')
      console.error('[security] Turnstile is not configured.', { reference })
      void logClientError(new Error('Turnstile site key is missing.'), reference)
      setError({ message, reference })
      onTokenRef.current('')
      onErrorRef.current?.()
      return
    }

    let cancelled = false

    loadTurnstileScript()
      .then(() => {
        if (cancelled || !containerRef.current || !window.turnstile) return
        containerRef.current.innerHTML = ''
        widgetIdRef.current = window.turnstile.render(containerRef.current, {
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
            console.error('[security] Turnstile failed to verify.', { reference })
            void logClientError(new Error('Turnstile failed to verify the challenge.'), reference)
            setError({ message: t('security.turnstileFailed'), reference })
            onTokenRef.current('')
            onErrorRef.current?.()
          },
          theme: 'auto',
          size,
        })
      })
      .catch((loadError: unknown) => {
        if (cancelled) return
        const reference = referenceRef.current
        console.error('[security] Turnstile could not load.', { reference, error: loadError })
        void logClientError(
          loadError instanceof Error ? loadError : new Error('Turnstile script could not load.'),
          reference,
        )
        setError({ message: t('security.turnstileUnavailable'), reference })
        onTokenRef.current('')
        onErrorRef.current?.()
      })

    return () => {
      cancelled = true
      const widgetId = widgetIdRef.current
      if (widgetId && window.turnstile) {
        window.turnstile.remove(widgetId)
      }
      widgetIdRef.current = null
      if (containerRef.current) {
        containerRef.current.innerHTML = ''
      }
    }
  }, [retryKey, siteKey, size, t])

  function retry(): void {
    referenceRef.current = createErrorReference()
    setError(null)
    setRetryKey((value) => value + 1)
    onRetry?.()
  }

  if (!siteKey) {
    return (
      <div role="status" className={`rounded-card border border-line bg-background p-3 text-sm ${className ?? ''}`}>
        <p className="text-muted-foreground">{error?.message ?? t('security.turnstileUnavailable')}</p>
      </div>
    )
  }

  if (compact) {
    return (
      <div className={cn('flex min-h-9 items-center justify-center', className)}>
        <div
          ref={containerRef}
          className={cn('min-h-9', displayError && 'hidden')}
        />
        {displayError ? (
          <div role="alert" className="flex min-h-9 flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-xs">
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
    <div className={className}>
      <div
        ref={containerRef}
        className={cn('min-h-[65px]', displayError && 'hidden')}
      />
      {displayError ? (
        <div role="alert" className="mt-2 rounded-card border border-line bg-background p-3 text-sm">
          <p className="text-muted-foreground">{displayError}</p>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="mt-2 px-0"
            onClick={retry}
          >
            {t('security.retryVerification')}
          </Button>
        </div>
      ) : null}
    </div>
  )
}
