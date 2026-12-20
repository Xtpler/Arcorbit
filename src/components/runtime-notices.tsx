import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Toaster, toast } from 'sonner'

import { createErrorReference, logClientError } from '@/lib/errors'

function isErrorEvent(value: unknown): value is Error {
  return value instanceof Error
}

export function RuntimeNotices() {
  const { i18n, t } = useTranslation()
  const queryClient = useQueryClient()
  const [offline, setOffline] = useState(() => !navigator.onLine)
  const [theme, setTheme] = useState<'dark' | 'light'>(() =>
    document.documentElement.classList.contains('light') ? 'light' : 'dark',
  )
  const direction = i18n.resolvedLanguage === 'ar' ? 'rtl' : 'ltr'

  useEffect(() => {
    const observer = new MutationObserver(() => {
      setTheme(document.documentElement.classList.contains('light') ? 'light' : 'dark')
    })
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    })
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    function handleOffline() {
      setOffline(true)
      toast.warning(t('runtime.offline'))
    }

    function handleOnline() {
      setOffline(false)
      toast.success(t('runtime.online'))
      void queryClient.invalidateQueries()
    }

    function report(error: unknown) {
      const refCode = createErrorReference()
      toast.error(t('errors.toastTitle'), {
        description: t('errors.toastDescription', { refCode }),
      })
      void logClientError(error, refCode).catch(() => undefined)
    }

    const previousOnError = window.onerror
    const onUnhandledRejection = (event: PromiseRejectionEvent) => {
      report(event.reason)
    }
    const onError: OnErrorEventHandler = (message, _source, _line, _column, error) => {
      report(isErrorEvent(error) ? error : message)
      if (typeof previousOnError === 'function') {
        previousOnError.call(window, message, _source, _line, _column, error)
      }
      return false
    }

    window.addEventListener('offline', handleOffline)
    window.addEventListener('online', handleOnline)
    window.addEventListener('unhandledrejection', onUnhandledRejection)
    window.onerror = onError

    return () => {
      window.removeEventListener('offline', handleOffline)
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('unhandledrejection', onUnhandledRejection)
      window.onerror = previousOnError
    }
  }, [queryClient, t])

  return (
    <>
      <Toaster
        dir={direction}
        position={direction === 'rtl' ? 'top-left' : 'top-right'}
        theme={theme}
        duration={5000}
        visibleToasts={3}
        toastOptions={{
          classNames: {
            toast: 'border border-line bg-card text-foreground shadow-lg',
            title: 'font-semibold',
            description: 'text-muted-foreground',
            success: 'border-s-2 border-s-cyan',
            error: 'border-s-2 border-s-glow',
            info: 'border-s-2 border-s-gate-violet',
            warning: 'border-s-2 border-s-cyan',
          },
        }}
      />
      {offline ? (
        <div
          role="status"
          className="sticky top-0 z-[80] border-b border-line bg-card px-4 py-2 text-center text-xs text-muted-foreground"
        >
          {t('runtime.offline')}
        </div>
      ) : null}
    </>
  )
}
