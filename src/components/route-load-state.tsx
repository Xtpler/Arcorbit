import { Component, useEffect, useState, type ErrorInfo, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'

interface RouteErrorBoundaryProps {
  children: ReactNode
  fallback: ReactNode
}

interface RouteErrorBoundaryState {
  error: Error | null
}

export class RouteErrorBoundary extends Component<
  RouteErrorBoundaryProps,
  RouteErrorBoundaryState
> {
  state: RouteErrorBoundaryState = { error: null }

  static getDerivedStateFromError(error: Error): RouteErrorBoundaryState {
    return { error }
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('A route failed to load.', error, errorInfo)
  }

  render() {
    return this.state.error ? this.props.fallback : this.props.children
  }
}

export function RouteLoadFailure() {
  const { t } = useTranslation()

  return (
    <div
      role="alert"
      className="mx-auto flex min-h-64 max-w-2xl flex-col items-center justify-center gap-4 px-4 py-12 text-center"
    >
      <div>
        <h1 className="text-xl font-semibold">{t('a11y.routeLoadErrorTitle')}</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {t('a11y.routeLoadErrorDescription')}
        </p>
      </div>
      <Button type="button" onClick={() => window.location.reload()}>
        {t('a11y.reloadPage')}
      </Button>
    </div>
  )
}

export function RouteLoadingFallback() {
  const { t } = useTranslation()
  const [timedOut, setTimedOut] = useState(false)

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      console.error('A route import has not resolved after 12 seconds.')
      setTimedOut(true)
    }, 12_000)

    return () => window.clearTimeout(timeout)
  }, [])

  if (timedOut) {
    return <RouteLoadFailure />
  }

  return (
    <main
      className="flex min-h-[65vh] items-center justify-center text-sm text-muted-foreground"
      role="status"
    >
      {t('a11y.loadingPage')}
    </main>
  )
}
