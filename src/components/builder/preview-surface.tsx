import { RotateCcw } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { PREVIEW_RUNTIME_HTML } from '../../../supabase/functions/_shared/preview-runtime-document'

export interface PreviewSurfaceFiles {
  html: string
  css: string
  js: string
}

interface PreviewSurfaceProps {
  files: PreviewSurfaceFiles
  language: 'ar' | 'en'
  title: string
  className?: string
  frameClassName?: string
}

interface RuntimeMessage {
  type?: unknown
  requestId?: unknown
}

const RUNTIME_TIMEOUT_MS = 15_000

export function PreviewSurface({
  files,
  language,
  title,
  className,
  frameClassName = 'h-[clamp(520px,66vh,78vh)]',
}: PreviewSurfaceProps) {
  const { t } = useTranslation()
  const [attempt, setAttempt] = useState(0)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const requestIdRef = useRef('')
  const timeoutRef = useRef<number | null>(null)

  const clearTimer = useCallback(() => {
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current)
      timeoutRef.current = null
    }
  }, [])

  useEffect(() => {
    return () => {
      clearTimer()
      requestIdRef.current = ''
    }
  }, [clearTimer, files, language, attempt])

  useEffect(() => {
    function handleMessage(event: MessageEvent) {
      const iframe = iframeRef.current
      if (!iframe || event.source !== iframe.contentWindow) {
        return
      }
      const data = event.data as RuntimeMessage | null
      if (!data || typeof data !== 'object' || data.requestId !== requestIdRef.current) {
        return
      }
      if (data.type === 'arcorbit-preview-loaded') {
        clearTimer()
        setStatus('ready')
      } else if (data.type === 'arcorbit-preview-error') {
        clearTimer()
        setStatus('error')
      }
    }

    window.addEventListener('message', handleMessage)
    return () => window.removeEventListener('message', handleMessage)
  }, [clearTimer])

  function handleFrameLoad() {
    const iframe = iframeRef.current
    const target = iframe?.contentWindow
    if (!iframe || !target) return
    const requestId = `ip-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
    requestIdRef.current = requestId
    clearTimer()
    timeoutRef.current = window.setTimeout(() => {
      if (requestIdRef.current !== requestId) return
      timeoutRef.current = null
      setStatus('error')
    }, RUNTIME_TIMEOUT_MS)
    target.postMessage(
      {
        type: 'arcorbit-preview-load',
        requestId,
        files,
        language,
      },
      '*',
    )
  }

  function retry() {
    clearTimer()
    setStatus('loading')
    setAttempt((current) => current + 1)
  }

  return (
    <div
      className={cn(
        'overflow-hidden rounded-card border border-line bg-background',
        className,
      )}
    >
      <div className={cn('relative w-full bg-surface', frameClassName)}>
        <iframe
          key={attempt}
          ref={iframeRef}
          srcDoc={PREVIEW_RUNTIME_HTML}
          title={title}
          sandbox="allow-scripts"
          referrerPolicy="no-referrer"
          onLoad={handleFrameLoad}
          className="block h-full w-full border-0 bg-surface"
        />
        {status === 'loading' ? (
          <div
            role="status"
            aria-live="polite"
            className="absolute inset-0 flex items-center justify-center bg-surface px-5"
          >
            <p className="text-sm font-medium text-foreground">
              {t('home.ideaGate.preview.loadingFrame')}
            </p>
          </div>
        ) : null}
        {status === 'error' ? (
          <div
            role="alert"
            className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-card px-5 text-center"
          >
            <p className="text-sm font-semibold text-foreground">
              {t('home.ideaGate.preview.runtimeError')}
            </p>
            <Button type="button" size="sm" variant="secondary" onClick={retry}>
              <RotateCcw aria-hidden="true" className="size-4" />
              {t('home.ideaGate.preview.retry')}
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  )
}
