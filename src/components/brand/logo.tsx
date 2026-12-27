import { useId } from 'react'

import { cn } from '@/lib/utils'

interface LogoProps {
  className?: string
}

export function Logo({ className }: LogoProps) {
  const rawId = useId().replace(/:/g, '')
  const gradientId = `arcorbit-mark-${rawId}`

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      focusable="false"
      onDragStart={(event) => event.preventDefault()}
      style={{ pointerEvents: 'none' }}
      className={cn('size-9', className)}
    >
      <defs>
        <linearGradient id={gradientId} x1="10" y1="8" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop style={{ stopColor: 'var(--color-gate-violet)' }} />
          <stop offset="1" style={{ stopColor: 'var(--color-cyan)' }} />
        </linearGradient>
      </defs>
      <g stroke={`url(#${gradientId})`} strokeLinecap="round">
        <path
          d="M16 52V30c0-9.941 7.163-18 16-18s16 8.059 16 18v22"
          strokeWidth="3.5"
        />
        <ellipse
          cx="32"
          cy="32"
          rx="24"
          ry="9"
          strokeWidth="1.5"
          transform="rotate(-34 32 32)"
        />
      </g>
      <circle cx="32" cy="32" r="4.5" fill="var(--color-photon)" />
    </svg>
  )
}
