import { CheckCircle2, Clock, XCircle } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import type { PreviewVersionStatus } from '@/lib/supabase/database.types'
import { cn } from '@/lib/utils'

const STATUS_STYLES: Record<PreviewVersionStatus, string> = {
  pending: 'border-line bg-card-strong text-muted-foreground',
  approved: 'border-cyan/40 bg-cyan/10 text-foreground',
  rejected: 'border-glow/40 bg-glow/10 text-foreground',
}

export function VersionStatusBadge({
  status,
  className,
}: {
  status: PreviewVersionStatus
  className?: string
}) {
  const { t } = useTranslation()
  const Icon = status === 'approved' ? CheckCircle2 : status === 'rejected' ? XCircle : Clock

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium',
        STATUS_STYLES[status],
        className,
      )}
    >
      <Icon
        aria-hidden="true"
        className={cn(
          'size-3.5 shrink-0',
          status === 'approved' ? 'text-cyan' : status === 'rejected' ? 'text-glow' : 'text-muted-foreground',
        )}
      />
      {t(`builder.status.${status}`)}
    </span>
  )
}
