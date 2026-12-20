import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { createErrorReference, logClientError } from '@/lib/errors'

interface TurnstileOptions {
  sitekey: string
  callback: (token: string) => void
  'expired-callback': () => void
  'error-callback': () => void
  theme: 'auto'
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
}

type ErrorState = { message: string; reference: string }

export function TurnstileField({ onToken, onError, className }: TurnstileFieldProps) {
  const { t } = useTranslation()
  const containerRef = useRef<HTMLDivElement>(null)
  const widgetIdRef = useRef<string | null>(null)
  const onTokenRef = useRef(onToken)
  const onErrorRef = useRef(onError)
  const referenceRef = useRef(createErrorReference())
  const [error, setError] = useState<ErrorState | null>(null)
  const [retryKey, setRetryKey] = useState(0)
  const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY?.trim()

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
  }, [retryKey, siteKey, t])

  if (!siteKey) {
    return (
      <div role="status" className={`rounded-card border border-line bg-background p-3 text-sm ${className ?? ''}`}>
        <p className="text-muted-foreground">{error?.message ?? t('security.turnstileUnavailable')}</p>
      </div>
    )
  }

  return (
    <div className={className}>
      <div ref={containerRef} className="min-h-[65px]" />
      {error ? (
        <div role="alert" className="mt-2 rounded-card border border-line bg-background p-3 text-sm">
          <p className="text-muted-foreground">{error.message}</p>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="mt-2 px-0"
            onClick={() => {
              referenceRef.current = createErrorReference()
              setError(null)
              setRetryKey((value) => value + 1)
            }}
          >
            {t('security.retryVerification')}
          </Button>
        </div>
      ) : null}
    </div>
  )
}
