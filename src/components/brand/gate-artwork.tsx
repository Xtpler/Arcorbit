import { cn } from '@/lib/utils'

interface GateArtworkProps {
  label: string
  variant?: number
  className?: string
}

export function GateArtwork({
  label,
  variant = 0,
  className,
}: GateArtworkProps) {
  const orbitAngle = variant % 2 === 0 ? 28 : -28
  const coreX = 400 + ((variant % 3) - 1) * 28

  return (
    <div
      role="img"
      aria-label={label}
      className={cn(
        'relative aspect-video overflow-hidden rounded-button border border-line bg-surface',
        className,
      )}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 800 450"
        fill="none"
        className="size-full"
      >
        <path
          d="M146 450V240C146 118 250 42 400 42s254 76 254 198v210"
          stroke="var(--color-gate-violet)"
          strokeOpacity=".44"
          strokeWidth="2"
        />
        <path
          d="M216 450V246c0-88 74-144 184-144s184 56 184 144v204"
          stroke="var(--line-strong)"
          strokeWidth="1.5"
        />
        <ellipse
          cx="400"
          cy="240"
          rx="280"
          ry="94"
          transform={`rotate(${orbitAngle} 400 240)`}
          stroke="var(--color-quantum-cyan)"
          strokeOpacity=".42"
          strokeWidth="1.5"
        />
        <ellipse
          cx="400"
          cy="240"
          rx="280"
          ry="94"
          transform={`rotate(${-orbitAngle} 400 240)`}
          stroke="var(--color-gate-violet)"
          strokeOpacity=".42"
          strokeWidth="1.5"
        />
        <circle cx={coreX} cy="240" r="44" fill="var(--color-gate-violet)" fillOpacity=".08" />
        <circle cx={coreX} cy="240" r="18" stroke="var(--color-gate-violet)" strokeOpacity=".8" />
        <circle cx={coreX} cy="240" r="5" fill="var(--color-quantum-cyan)" />
      </svg>
    </div>
  )
}
