import { AlertTriangle, LoaderCircle, Monitor, RotateCcw, Smartphone, Tablet } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { ProjectPreviewVersionRow } from '@/lib/supabase/database.types'
import { getPreviewVersionFiles } from '@/lib/supabase/previews'
import { PREVIEW_RUNTIME_HTML } from '../../../supabase/functions/_shared/preview-runtime-document'

type DeviceMode = 'desktop' | 'tablet' | 'mobile'

const DEVICES: Array<{
  id: DeviceMode
  icon: typeof Monitor
  widthClass: string
  labelKey: string
}> = [
  { id: 'desktop', icon: Monitor, widthClass: 'max-w-none', labelKey: 'builder.devices.desktop' },
  { id: 'tablet', icon: Tablet, widthClass: 'max-w-[768px]', labelKey: 'builder.devices.tablet' },
  { id: 'mobile', icon: Smartphone, widthClass: 'max-w-[390px]', labelKey: 'builder.devices.mobile' },
]

const RUNTIME_TIMEOUT_MS = 15_000

interface PreviewFrameProps {
  version: ProjectPreviewVersionRow | null
  busy?: boolean
  busyTitle?: string
  busyLabel?: string
  error?: string | null
  onRetry?: () => void
  className?: string
  heightClass?: string
}

interface RuntimeMessage {
  type?: unknown
  requestId?: unknown
  message?: unknown
}

export function PreviewFrame({
  version,
  busy = false,
  busyTitle,
  busyLabel,
  error = null,
  onRetry,
  className,
  heightClass = 'h-[520px] sm:h-[620px]',
}: PreviewFrameProps) {
  const { t } = useTranslation()
  const [device, setDevice] = useState<DeviceMode>('desktop')
  const [attempt, setAttempt] = useState(0)
  const [frameState, setFrameState] = useState<{
    key: string
    status: 'ready' | 'error'
    error: string
  } | null>(null)

  const iframeRef = useRef<HTMLIFrameElement>(null)
  const requestIdRef = useRef('')
  const timeoutRef = useRef<number | null>(null)

  const versionId = version?.id ?? ''
  const currentKey = `${versionId}:${attempt}`
  const files = useMemo(() => getPreviewVersionFiles(version), [version])
  const language = version?.analysis?.language === 'ar' ? 'ar' : 'en'

  const clearTimer = useCallback(() => {
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current)
      timeoutRef.current = null
    }
  }, [])

  useEffect(() => clearTimer, [clearTimer, currentKey])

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
        setFrameState({ key: currentKey, status: 'ready', error: '' })
      } else if (data.type === 'arcorbit-preview-error') {
        clearTimer()
        setFrameState({
          key: currentKey,
          status: 'error',
          error:
            typeof data.message === 'string' && data.message.trim()
              ? data.message.trim().slice(0, 240)
              : '',
        })
      }
    }

    window.addEventListener('message', handleMessage)
    return () => window.removeEventListener('message', handleMessage)
  }, [clearTimer, currentKey])

  function handleFrameLoad() {
    const iframe = iframeRef.current
    const target = iframe?.contentWindow
    if (!iframe || !target || !version) {
      return
    }
    const requestId = `pv-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
    requestIdRef.current = requestId
    clearTimer()
    timeoutRef.current = window.setTimeout(() => {
      if (requestIdRef.current !== requestId) {
        return
      }
      timeoutRef.current = null
      setFrameState({
        key: currentKey,
        status: 'error',
        error: t('builder.runtimeTimeout'),
      })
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

  function reloadFrame() {
    setAttempt((current) => current + 1)
  }

  const activeFrameState = frameState?.key === currentKey ? frameState : null
  const status: 'loading' | 'ready' | 'error' = activeFrameState?.status ?? 'loading'
  const runtimeError = activeFrameState?.error ?? ''
  const runtimeFailure = status === 'error' ? (runtimeError || t('builder.runtimeError')) : null
  const displayError = error ?? runtimeFailure
  const showLoading = !busy && !displayError && status === 'loading'
  const empty = !version && !busy && !displayError

  return (
    <div
      className={cn(
        'overflow-hidden rounded-card border border-line bg-card shadow-[0_18px_50px_-36px_rgba(76,29,149,0.45)]',
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-card-strong px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <span aria-hidden="true" className="hidden items-center gap-1.5 sm:flex">
            <span className="size-2 rounded-full bg-line-strong" />
            <span className="size-2 rounded-full bg-line-strong" />
            <span className="size-2 rounded-full bg-cyan/70" />
          </span>
          <span className="truncate text-xs font-semibold">
            {t('builder.livePreview')}
          </span>
          {version ? (
            <span className="rounded-full border border-line bg-card px-2 py-0.5 text-xs text-muted-foreground">
              v{version.version_number}
            </span>
          ) : null}
        </div>

        <div
          role="group"
          aria-label={t('builder.deviceLabel')}
          className="flex items-center gap-1 rounded-button border border-line bg-card p-1"
        >
          {DEVICES.map((item) => {
            const Icon = item.icon
            const label = t(item.labelKey)
            const active = device === item.id
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                aria-label={label}
                title={label}
                onClick={() => setDevice(item.id)}
                className={cn(
                  'inline-flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-button px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  active
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:bg-card-strong hover:text-foreground',
                )}
              >
                <Icon aria-hidden="true" className="size-4 shrink-0" />
                <span className="hidden md:inline">{label}</span>
              </button>
            )
          })}
        </div>
      </div>

      <div
        className={cn(
          'relative flex items-stretch justify-center overflow-hidden bg-background/70 p-2 sm:p-3',
          heightClass,
        )}
        aria-busy={busy || (Boolean(version) && status === 'loading')}
      >
        <div
          className={cn(
            'relative h-full w-full overflow-hidden rounded-button border border-line bg-white shadow-[0_12px_36px_-24px_rgba(5,6,10,0.65)]',
            DEVICES.find((item) => item.id === device)?.widthClass,
          )}
        >
          {version ? (
            <iframe
              key={`${version.id}-${attempt}`}
              ref={iframeRef}
              srcDoc={PREVIEW_RUNTIME_HTML}
              title={t('builder.previewFrameTitle', {
                title: version.title || t('builder.untitledProject'),
              })}
              sandbox="allow-scripts"
              referrerPolicy="no-referrer"
              onLoad={handleFrameLoad}
              className="block h-full w-full border-0 bg-white"
            />
          ) : null}

          {busy ? (
            <div
              role="status"
              aria-live="polite"
              className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-background/95 px-5 text-center"
            >
              <LoaderCircle
                aria-hidden="true"
                className="size-7 text-accent-text motion-safe:animate-spin"
              />
              <div className="max-w-sm">
                <p className="text-sm font-semibold">
                  {busyTitle || t('builder.generatingTitle')}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {busyLabel || t('builder.generatingDefault')}
                </p>
              </div>
            </div>
          ) : displayError ? (
            <div
              role="alert"
              className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-background/95 px-5 text-center"
            >
              <AlertTriangle aria-hidden="true" className="size-7 text-glow" />
              <div className="max-w-sm">
                <p className="text-sm font-semibold">{t('builder.previewErrorTitle')}</p>
                <p
                  dir="auto"
                  className="mt-1 text-xs leading-relaxed text-muted-foreground [overflow-wrap:anywhere]"
                >
                  {displayError}
                </p>
              </div>
              {error && !onRetry ? null : (
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    if (error && onRetry) {
                      onRetry()
                    } else {
                      reloadFrame()
                    }
                  }}
                >
                  <RotateCcw aria-hidden="true" className="size-4" />
                  {t('builder.retry')}
                </Button>
              )}
            </div>
          ) : showLoading && version ? (
            <div
              role="status"
              aria-live="polite"
              className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-white px-5 text-center"
            >
              <LoaderCircle
                aria-hidden="true"
                className="size-6 text-gate-violet motion-safe:animate-spin"
              />
              <p className="text-xs font-medium text-slate-600">
                {t('builder.previewLoading')}
              </p>
            </div>
          ) : empty ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 px-5 text-center">
              <p className="text-sm font-semibold text-muted-foreground">
                {t('builder.previewEmptyTitle')}
              </p>
              <p className="max-w-sm text-xs leading-relaxed text-muted-foreground">
                {t('builder.previewEmptyBody')}
              </p>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}
