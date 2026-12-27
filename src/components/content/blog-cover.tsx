import { useId } from 'react'
import { blogCoverParameters } from '@/components/content/blog-cover-data'

interface BlogCoverProps {
  seed: string
  title: string
  className?: string
}

export function BlogCover({ seed, title, className }: BlogCoverProps) {
  const id = useId().replace(/:/g, '')
  const { hash, rotation, centerX, centerY, rx, ry, primary, secondary } =
    blogCoverParameters(seed || title)

  return (
    <svg
      role="img"
      aria-label={title}
      viewBox="0 0 640 360"
      fill="none"
      className={className}
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <linearGradient id={`${id}-glow`} x1="0" y1="0" x2="640" y2="360">
          <stop stopColor={primary} stopOpacity=".34" />
          <stop offset="1" stopColor={secondary} stopOpacity=".04" />
        </linearGradient>
        <radialGradient id={`${id}-core`}>
          <stop stopColor={secondary} stopOpacity=".5" />
          <stop offset="1" stopColor={primary} stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="640" height="360" fill="var(--color-void)" />
      <rect width="640" height="360" fill={`url(#${id}-glow)`} />
      <circle cx={centerX} cy={centerY} r={116 + (hash % 30)} fill={`url(#${id}-core)`} />
      <path
        d={`M${centerX - 115} 360V${centerY + 25}C${centerX - 115} ${centerY - 94} ${centerX - 49} ${centerY - 150} ${centerX} ${centerY - 150}S${centerX + 115} ${centerY - 94} ${centerX + 115} ${centerY + 25}V360`}
        stroke={primary}
        strokeOpacity=".78"
        strokeWidth="2"
      />
      <path
        d={`M${centerX - 77} 360V${centerY + 35}C${centerX - 77} ${centerY - 45} ${centerX - 32} ${centerY - 94} ${centerX} ${centerY - 94}S${centerX + 77} ${centerY - 45} ${centerX + 77} ${centerY + 35}V360`}
        stroke={secondary}
        strokeOpacity=".42"
      />
      <ellipse
        cx={centerX}
        cy={centerY}
        rx={rx}
        ry={ry}
        stroke={primary}
        strokeOpacity=".8"
        transform={`rotate(${rotation} ${centerX} ${centerY})`}
      />
      <ellipse
        cx={centerX}
        cy={centerY}
        rx={rx}
        ry={ry}
        stroke={secondary}
        strokeOpacity=".72"
        transform={`rotate(${rotation + 72} ${centerX} ${centerY})`}
      />
      <circle cx={centerX} cy={centerY} r="7" fill={secondary} />
      <path d="M0 300H640M0 324H640" stroke="var(--color-photon)" strokeOpacity=".04" />
    </svg>
  )
}
