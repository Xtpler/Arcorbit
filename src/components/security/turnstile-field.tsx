import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'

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
    script.onload = () => window.turnstile ? resolve() : reject(new Error('Turnstile did not initialize.'))
    script.onerror = () => reject(new Error('Turnstile could not load.'))
    document.head.appendChild(script)
  })

  return scriptPromise
}

export function TurnstileField({
  onToken,
  onError,
}: {
  onToken: (token: string) => void
  onError: (message: string) => void
}) {
  const { t } = useTranslation()
  const containerRef = useRef<HTMLDivElement>(null)
  const callbackRef = useRef({ onToken, onError })
  const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY?.trim() ?? ''

  useEffect(() => {
    callbackRef.current = { onToken, onError }
  }, [onError, onToken])

  useEffect(() => {
    if (!siteKey) {
      callbackRef.current.onError(t('security.turnstileMissing'))
      return undefined
    }

    let active = true
    let widgetId: string | null = null
    void loadTurnstileScript()
      .then(() => {
        if (!active || !containerRef.current || !window.turnstile) return
        widgetId = window.turnstile.render(containerRef.current, {
          sitekey: siteKey,
          theme: 'auto',
          callback: (token) => callbackRef.current.onToken(token),
          'expired-callback': () => {
            callbackRef.current.onToken('')
            callbackRef.current.onError(t('security.turnstileFailed'))
          },
          'error-callback': () => {
            callbackRef.current.onToken('')
            callbackRef.current.onError(t('security.turnstileFailed'))
          },
        })
      })
      .catch(() => callbackRef.current.onError(t('security.turnstileFailed')))

    return () => {
      active = false
      if (widgetId && window.turnstile) window.turnstile.remove(widgetId)
    }
  }, [siteKey, t])

  return (
    <div>
      <div ref={containerRef} aria-label={t('security.turnstileLabel')} />
      {!siteKey ? (
        <p role="alert" className="mt-2 text-sm text-glow">
          {t('security.turnstileMissing')}
        </p>
      ) : null}
    </div>
  )
}
