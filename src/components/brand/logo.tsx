import { useId } from 'react'

import { cn } from '@/lib/utils'

interface LogoProps {
  className?: string
}

export function Logo({ className }: LogoProps) {
  const rawId = useId().replace(/:/g, '')
  const gradientId = `qg-gate-${rawId}`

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
          <stop offset="1" style={{ stopColor: 'var(--color-quantum-cyan)' }} />
        </linearGradient>
      </defs>
      <g stroke={`url(#${gradientId})`} strokeLinecap="round">
        <path
          d="M16 52V30c0-9.941 7.163-18 16-18s16 8.059 16 18v22"
          strokeWidth="3.5"
        />
        <path
          d="M23 52V31c0-5.523 4.029-10 9-10s9 4.477 9 10v21"
          strokeWidth="1.5"
          opacity=".65"
        />
        <ellipse
          cx="32"
          cy="32"
          rx="22"
          ry="8"
          strokeWidth="1.5"
          transform="rotate(45 32 32)"
          opacity=".9"
        />
        <ellipse
          cx="32"
          cy="32"
          rx="22"
          ry="8"
          strokeWidth="1.5"
          transform="rotate(-45 32 32)"
          opacity=".9"
        />
      </g>
      <circle cx="32" cy="32" r="9" fill={`url(#${gradientId})`} opacity=".22" />
      <circle cx="32" cy="32" r="4" fill="var(--color-primary-foreground)" />
    </svg>
  )
}
