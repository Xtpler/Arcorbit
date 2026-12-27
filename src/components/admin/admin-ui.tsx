import {
  Component,
  useEffect,
  useId,
  useRef,
  type ErrorInfo,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import { AlertCircle, Inbox, RefreshCw, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export function AdminSkeleton({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn('block animate-pulse rounded-button bg-card-strong motion-reduce:animate-none', className)}
    />
  )
}

export function AdminPageSkeleton() {
  return (
    <div role="status" aria-live="polite" className="space-y-4">
      <span className="sr-only">Loading…</span>
      <AdminSkeleton className="h-8 w-48" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <AdminSkeleton key={index} className="h-28 rounded-card" />
        ))}
      </div>
      <AdminSkeleton className="h-64 rounded-card" />
    </div>
  )
}

export function AdminQueryState({
  loading,
  error,
  empty,
  onRetry,
  emptyTitle,
  emptyHint,
  emptyAction,
  children,
}: {
  loading: boolean
  error: boolean
  empty: boolean
  onRetry?: () => void
  emptyTitle?: string
  emptyHint?: string
  emptyAction?: ReactNode
  children?: ReactNode
}) {
  const { t } = useTranslation()
  if (loading) return <AdminPageSkeleton />
  if (error) {
    return (
      <div role="alert" className="rounded-card border border-line bg-card p-6">
        <div className="flex items-start gap-3">
          <AlertCircle aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-accent-text" />
          <div className="min-w-0">
            <p className="font-semibold">{t('adminUi.loadErrorTitle')}</p>
            <p className="mt-1 text-sm text-muted-foreground">{t('adminUi.loadErrorHint')}</p>
            {onRetry ? (
              <Button type="button" variant="secondary" className="mt-4 min-h-11" onClick={onRetry}>
                <RefreshCw aria-hidden="true" className="size-4" />
                {t('adminUi.retry')}
              </Button>
            ) : null}
          </div>
        </div>
      </div>
    )
  }
  if (empty) {
    return (
      <div className="flex flex-col items-center rounded-card border border-line bg-card px-5 py-10 text-center">
        <span className="inline-flex size-12 items-center justify-center rounded-full border border-line bg-background text-muted-foreground">
          <Inbox aria-hidden="true" className="size-5" />
        </span>
        <p className="mt-4 font-semibold">{emptyTitle ?? t('admin.empty')}</p>
        {emptyHint ? <p className="mt-1 max-w-md text-sm text-muted-foreground">{emptyHint}</p> : null}
        {emptyAction ? <div className="mt-4">{emptyAction}</div> : null}
      </div>
    )
  }
  return <>{children}</>
}

export function AdminBadge({
  children,
  tone = 'neutral',
  className,
}: {
  children: ReactNode
  tone?: 'neutral' | 'violet' | 'cyan' | 'warning' | 'danger' | 'success'
  className?: string
}) {
  const tones: Record<string, string> = {
    neutral: 'border-line bg-card-strong text-muted-foreground',
    violet: 'border-primary/40 bg-primary/15 text-accent-text',
    cyan: 'border-accent/35 bg-accent/10 text-accent dark:text-accent',
    warning: 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300',
    danger: 'border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300',
    success: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  }
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold leading-5', tones[tone], className)}>
      {children}
    </span>
  )
}

export function AdminToggle({
  checked,
  onChange,
  label,
  disabled = false,
}: {
  checked: boolean
  onChange: (checked: boolean) => void
  label: string
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-11 w-12 shrink-0 items-center rounded-full px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-60',
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'relative inline-flex h-6 w-11 items-center rounded-full border transition-colors',
          checked ? 'border-primary bg-primary' : 'border-line-strong bg-background',
        )}
      >
        <span
          className={cn(
            'inline-block size-4 rounded-full border border-line-strong bg-primary-foreground shadow transition-transform',
            checked ? 'translate-x-5 rtl:-translate-x-5' : 'translate-x-1 rtl:-translate-x-1',
          )}
        />
      </span>
    </button>
  )
}

export function AdminField({
  label,
  hint,
  error,
  children,
  className,
}: {
  label: string
  hint?: string
  error?: string
  children: ReactNode
  className?: string
}) {
  return (
    <label className={cn('block min-w-0 text-sm font-medium', className)}>
      <span className="block">{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-xs font-normal text-muted-foreground">{hint}</span> : null}
      {error ? <span className="mt-1 block text-xs font-normal text-red-700 dark:text-red-300">{error}</span> : null}
    </label>
  )
}

export const adminInputClass =
  'mt-1 block min-h-11 w-full rounded-button border border-line bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

export const adminTextareaClass =
  'mt-1 block w-full rounded-button border border-line bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',')

function useDialogBehavior(open: boolean, onClose: () => void) {
  const panelRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const panel = panelRef.current
    const focusables = () => panel
      ? Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter((element) => element.offsetParent !== null)
      : []
    const initial = panel?.querySelector<HTMLElement>('[data-autofocus]') ?? focusables()[0] ?? panel
    initial?.focus()

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
        return
      }
      if (event.key !== 'Tab') return
      const items = focusables()
      if (items.length === 0) {
        event.preventDefault()
        panel?.focus()
        return
      }
      const first = items[0]
      const last = items[items.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = previousOverflow
      if (previousFocus?.isConnected) previousFocus.focus()
    }
  }, [open, onClose])
  return panelRef
}

export function AdminModal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  placement = 'center',
  size = 'md',
}: {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  children: ReactNode
  footer?: ReactNode
  placement?: 'center' | 'end' | 'bottom'
  size?: 'sm' | 'md' | 'lg' | 'xl'
}) {
  const { t } = useTranslation()
  const titleId = useId()
  const descriptionId = useId()
  const panelRef = useDialogBehavior(open, onClose)
  if (!open) return null
  const sizeClass = {
    sm: 'sm:max-w-sm',
    md: 'sm:max-w-lg',
    lg: 'sm:max-w-2xl',
    xl: 'sm:max-w-4xl',
  }[size]
  const panelClass = placement === 'end'
    ? 'relative z-10 flex h-full w-full flex-col overflow-hidden border-s border-line bg-card shadow-2xl sm:max-w-2xl'
    : placement === 'bottom'
      ? `relative z-10 flex max-h-[88dvh] w-full flex-col overflow-hidden rounded-t-card border border-line bg-card shadow-2xl sm:mx-auto sm:max-w-xl sm:rounded-card ${sizeClass}`
      : `relative z-10 flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-card border border-line bg-card shadow-2xl ${sizeClass}`
  const wrapperClass = placement === 'end'
    ? 'fixed inset-0 z-[110] flex justify-end'
    : placement === 'bottom'
      ? 'fixed inset-0 z-[110] flex items-end justify-center sm:items-center sm:p-4'
      : 'fixed inset-0 z-[110] flex items-center justify-center p-4'

  return createPortal(
    <div className={wrapperClass}>
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-void/70"
        onClick={onClose}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
        className={panelClass}
      >
        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-line px-4 py-4 sm:px-5">
          <div className="min-w-0">
            <h2 id={titleId} className="text-lg font-semibold">{title}</h2>
            {description ? (
              <p id={descriptionId} className="mt-1 text-sm text-muted-foreground">{description}</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('adminUi.close')}
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-button border border-line bg-background text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-5">{children}</div>
        {footer ? (
          <footer className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-line bg-card px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5">
            {footer}
          </footer>
        ) : null}
      </div>
    </div>,
    document.body,
  )
}

export function AdminConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel,
  busy = false,
  onConfirm,
  onCancel,
}: {
  open: boolean
  title: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
  busy?: boolean
  onConfirm: () => void
  onCancel: () => void
}) {
  const { t } = useTranslation()
  return (
    <AdminModal
      open={open}
      onClose={onCancel}
      title={title}
      size="sm"
      footer={(
        <>
          <Button type="button" variant="secondary" className="min-h-11" onClick={onCancel} disabled={busy}>
            {cancelLabel ?? t('adminUi.cancel')}
          </Button>
          <Button type="button" className="min-h-11" onClick={onConfirm} disabled={busy}>
            {busy ? t('admin.saving') : (confirmLabel ?? t('adminUi.confirm'))}
          </Button>
        </>
      )}
    >
      <p className="text-sm leading-relaxed text-muted-foreground">{message}</p>
    </AdminModal>
  )
}

interface BoundaryProps {
  children: ReactNode
}

interface BoundaryState {
  hasError: boolean
}

export class AdminErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { hasError: false }

  static getDerivedStateFromError(): BoundaryState {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Admin section crashed.', error, info.componentStack)
  }

  render() {
    if (this.state.hasError) {
      return <AdminCrashFallback onRetry={() => this.setState({ hasError: false })} />
    }
    return this.props.children
  }
}

function AdminCrashFallback({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation()
  return (
    <div role="alert" className="rounded-card border border-line bg-card p-6">
      <div className="flex items-start gap-3">
        <AlertCircle aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-accent-text" />
        <div>
          <p className="font-semibold">{t('adminUi.crashTitle')}</p>
          <p className="mt-1 text-sm text-muted-foreground">{t('adminUi.crashHint')}</p>
          <Button type="button" variant="secondary" className="mt-4 min-h-11" onClick={onRetry}>
            <RefreshCw aria-hidden="true" className="size-4" />
            {t('adminUi.retry')}
          </Button>
        </div>
      </div>
    </div>
  )
}
