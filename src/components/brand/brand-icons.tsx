import type { ReactElement, SVGProps } from 'react'

/**
 * Arcorbit brand icon set.
 * Every mark is drawn from the same vocabulary — arch, orbit ring and core
 * dot — at one 1.5 stroke width with rounded corners/caps.
 */
export type BrandIconProps = SVGProps<SVGSVGElement>

function Mark({ children, ...props }: BrandIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {children}
    </svg>
  )
}

const ARCH = 'M5 20v-7a7 7 0 0 1 14 0v7'
const ARCH_FLOOR = 'M3.5 20h17'

/**
 * Half-arch theme mark: a dome arch on a baseline with a celestial core.
 * Light action = sun disc with short rays; dark action = orbit ring + dot.
 * The two states are intentionally different glyphs.
 */
export function ThemeArchIcon({ mode, ...props }: BrandIconProps & { mode: 'sun' | 'moon' }) {
  return (
    <Mark {...props}>
      <path d="M4.5 14.5a7.5 7.5 0 0 1 15 0" />
      <path d="M3.5 14.5h17" />
      {mode === 'sun' ? (
        <>
          <circle cx="12" cy="10.6" r="2.3" fill="currentColor" stroke="none" />
          <path d="M12 5.6v1.3M7.6 7.2l.9.9M16.4 7.2l-.9.9" />
        </>
      ) : (
        <>
          <ellipse cx="12" cy="10.8" rx="4.4" ry="1.7" transform="rotate(-20 12 10.8)" />
          <circle cx="12" cy="10.8" r="1.7" fill="currentColor" stroke="none" />
        </>
      )}
    </Mark>
  )
}

/** Globe built from orbit rings with a central arch meridian. */
export function LanguageGlobeIcon(props: BrandIconProps) {
  return (
    <Mark {...props}>
      <circle cx="12" cy="12" r="8.2" />
      <path d="M12 3.8c2.7 2.3 2.7 14.1 0 16.4" />
      <path d="M12 3.8c-2.7 2.3-2.7 14.1 0 16.4" />
      <path d="M4.1 12h15.8" />
      <path d="M9.4 7.4a4.4 4.4 0 0 1 5.2 0" opacity={0.55} />
    </Mark>
  )
}

/** Arch with a core dot — the idea input mark. */
export function IdeaArchIcon(props: BrandIconProps) {
  return (
    <Mark {...props}>
      <path d={ARCH} />
      <ellipse cx="12" cy="11.4" rx="3.5" ry="1.5" transform="rotate(-18 12 11.4)" />
      <circle cx="12" cy="11.4" r="1.5" fill="currentColor" stroke="none" />
    </Mark>
  )
}

/** Arrow entering a gate jamb — submit action. */
export function EnterGateIcon(props: BrandIconProps) {
  return (
    <Mark {...props}>
      <path d="M19.5 4.5v15" />
      <path d="M4.5 12h11" />
      <path d="M10.5 7l5 5-5 5" />
    </Mark>
  )
}

/* ---------------------------------- Services ---------------------------------- */

export function ServiceDesignIcon(props: BrandIconProps) {
  return (
    <Mark {...props}>
      <path d="M4 20v-8.5a8 8 0 0 1 16 0V20" />
      <path d="M4 13.5h16" />
      <circle cx="7" cy="10.9" r="0.8" fill="currentColor" stroke="none" />
      <circle cx="9.6" cy="10.9" r="0.8" fill="currentColor" stroke="none" />
      <path d="M9.5 17.5l1-3.4 3.5-1 2 2-3.4 1-1 3.4z" />
    </Mark>
  )
}

export function ServiceCodeIcon(props: BrandIconProps) {
  return (
    <Mark {...props}>
      <path d={ARCH} />
      <path d="M9.8 12.6L7.4 15l2.4 2.4" />
      <path d="M14.2 12.6l2.4 2.4-2.4 2.4" />
      <path d="M13.2 11.4l-2.4 7.2" />
    </Mark>
  )
}

export function ServiceAppsIcon(props: BrandIconProps) {
  return (
    <Mark {...props}>
      <path d="M4 20v-8.5a8 8 0 0 1 16 0V20" />
      <rect x="7.4" y="13.4" width="3.7" height="2.8" rx="0.9" />
      <rect x="12.9" y="13.4" width="3.7" height="2.8" rx="0.9" />
      <rect x="7.4" y="17.1" width="3.7" height="1.6" rx="0.8" />
      <rect x="12.9" y="17.1" width="3.7" height="1.6" rx="0.8" />
    </Mark>
  )
}

export function ServiceMobileIcon(props: BrandIconProps) {
  return (
    <Mark {...props}>
      <rect x="8.5" y="2.8" width="7" height="18.4" rx="2.4" />
      <path d="M10.8 5.2h2.4" />
      <circle cx="12" cy="18.2" r="0.8" fill="currentColor" stroke="none" />
      <path d="M3.6 9.2v5.6M20.4 9.2v5.6" opacity={0.55} />
    </Mark>
  )
}

export function ServiceCommerceIcon(props: BrandIconProps) {
  return (
    <Mark {...props}>
      <path d="M5.5 8.5h13l-1 11a1.6 1.6 0 0 1-1.6 1.5H8.1a1.6 1.6 0 0 1-1.6-1.5z" />
      <path d="M9 9V7.2a3 3 0 0 1 6 0V9" />
      <ellipse cx="12" cy="14.6" rx="2.4" ry="1.1" transform="rotate(-16 12 14.6)" />
      <circle cx="12" cy="14.6" r="0.9" fill="currentColor" stroke="none" />
    </Mark>
  )
}

export function ServiceSupportIcon(props: BrandIconProps) {
  return (
    <Mark {...props}>
      <circle cx="12" cy="12" r="8.2" />
      <path d="M8.4 12.2a3.6 3.6 0 0 1 7.2 0" />
      <path d="M7.6 12.4v2.2a1.6 1.6 0 0 0 1.6 1.6h1.2v-3.8H9.2a1.6 1.6 0 0 0-1.6 0zM16.4 12.4v2.2a1.6 1.6 0 0 1-1.6 1.6h-1.2v-3.8h1.2a1.6 1.6 0 0 1 1.6 0z" />
    </Mark>
  )
}

/* ---------------------------------- Audience ---------------------------------- */

export function AudienceLaunchIcon(props: BrandIconProps) {
  return (
    <Mark {...props}>
      <path d="M12 3c2.6 1.4 4 4 4 7.2l-2.2 2.2h-3.6L8 10.2C8 7 9.4 4.4 12 3z" />
      <circle cx="12" cy="8.4" r="1.5" />
      <path d="M10.2 14.6L9 18l3-1.2M13.8 14.6L15 18l-3-1.2" />
      <path d="M6 20c1.2-1.6 2.6-2.4 4-2.4M18 20c-1.2-1.6-2.6-2.4-4-2.4" />
    </Mark>
  )
}

export function AudienceStoreIcon(props: BrandIconProps) {
  return (
    <Mark {...props}>
      <path d="M4.5 9.5L6 4.5h12l1.5 5" />
      <path d="M4.5 9.5a2.5 2.5 0 0 0 5 0 2.5 2.5 0 0 0 5 0 2.5 2.5 0 0 0 5 0" />
      <path d="M5.5 11.5V20h13v-8.5" />
      <path d="M10 20v-4.5h4V20" />
    </Mark>
  )
}

export function AudienceClinicIcon(props: BrandIconProps) {
  return (
    <Mark {...props}>
      <path d="M4 20v-8a8 8 0 0 1 16 0v8" />
      <path d="M12 9.5v6M9 12.5h6" />
      <path d={ARCH_FLOOR} />
    </Mark>
  )
}

export function AudienceCreativeIcon(props: BrandIconProps) {
  return (
    <Mark {...props}>
      <path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.2 0 1.8-.9 1.8-1.9 0-.6-.3-1-.6-1.4-.3-.4-.6-.8-.6-1.4 0-1 .8-1.8 1.8-1.8h1.6A4 4 0 0 0 20 10c0-3.6-3.6-6.5-8-6.5z" />
      <circle cx="8" cy="11" r="1" fill="currentColor" stroke="none" />
      <circle cx="11.5" cy="7.8" r="1" fill="currentColor" stroke="none" />
      <circle cx="15.6" cy="8.4" r="1" fill="currentColor" stroke="none" />
    </Mark>
  )
}

/* ---------------------------------- Why items ---------------------------------- */

export function WhyQualityIcon(props: BrandIconProps) {
  return (
    <Mark {...props}>
      <path d="M12 3l7 2.6v5.6c0 4.4-2.9 7.6-7 9.3-4.1-1.7-7-4.9-7-9.3V5.6z" />
      <path d="M8.8 11.8l2.2 2.2 4.2-4.4" />
    </Mark>
  )
}

export function WhyDevicesIcon(props: BrandIconProps) {
  return (
    <Mark {...props}>
      <rect x="3" y="5" width="13" height="10" rx="1.8" />
      <path d="M3 18.5h10" />
      <rect x="15.5" y="9.5" width="5.5" height="10" rx="1.6" />
      <path d="M17.6 17.6h1.3" />
    </Mark>
  )
}

export function WhySpeedIcon(props: BrandIconProps) {
  return (
    <Mark {...props}>
      <path d="M4.5 18a8.5 8.5 0 1 1 15 0" />
      <path d="M12 14l4.2-4.2" />
      <circle cx="12" cy="14" r="1.6" fill="currentColor" stroke="none" />
      <path d="M4 18h16" />
    </Mark>
  )
}

export function WhyChatIcon(props: BrandIconProps) {
  return (
    <Mark {...props}>
      <path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7A2.5 2.5 0 0 1 17.5 16H9l-4.4 3.4A1 1 0 0 1 3 18.6z" />
      <circle cx="8.8" cy="10" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="12" cy="10" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="15.2" cy="10" r="0.9" fill="currentColor" stroke="none" />
    </Mark>
  )
}

/* ---------------------------------- Contact ---------------------------------- */

export function ContactMailIcon(props: BrandIconProps) {
  return (
    <Mark {...props}>
      <rect x="3" y="5" width="18" height="14" rx="2.4" />
      <path d="M4 7.2l8 5.6 8-5.6" />
    </Mark>
  )
}

/* ---------------------------------- Process glyphs ---------------------------------- */

export function StepDiscoverIcon(props: BrandIconProps) {
  return (
    <Mark {...props}>
      <ellipse cx="12" cy="12" rx="8.4" ry="3.8" transform="rotate(-24 12 12)" />
      <circle cx="12" cy="12" r="2.1" />
      <circle cx="18.6" cy="7.4" r="1.1" fill="currentColor" stroke="none" />
    </Mark>
  )
}

export function StepPlanIcon(props: BrandIconProps) {
  return (
    <Mark {...props}>
      <path d={ARCH} />
      <path d="M9 12.5h6M9 15.5h6M9 18.5h3.6" />
    </Mark>
  )
}

export function StepDesignIcon(props: BrandIconProps) {
  return (
    <Mark {...props}>
      <path d="M5 19l1.1-4L15.4 5.7a2.1 2.1 0 0 1 3 3L9.1 18 5 19z" />
      <path d="M13.8 7.3l2.9 2.9" />
      <circle cx="18.4" cy="5.6" r="1" fill="currentColor" stroke="none" />
    </Mark>
  )
}

export function StepBuildIcon(props: BrandIconProps) {
  return (
    <Mark {...props}>
      <rect x="4" y="4" width="7" height="7" rx="1.4" />
      <rect x="13" y="4" width="7" height="7" rx="1.4" />
      <rect x="4" y="13" width="7" height="7" rx="1.4" />
      <path d="M13.5 16.5h6M16.5 13.5v6" />
    </Mark>
  )
}

export function StepLaunchIcon(props: BrandIconProps) {
  return (
    <Mark {...props}>
      <path d="M5 19.5v-5.8a7 7 0 0 1 14 0v5.8" />
      <path d="M12 14V4" />
      <path d="M8.6 7.4L12 4l3.4 3.4" />
      <circle cx="12" cy="17.4" r="1.3" fill="currentColor" stroke="none" />
    </Mark>
  )
}

export function StepCallIcon(props: BrandIconProps) {
  return (
    <Mark {...props}>
      <path d={ARCH} />
      <path d="M9.4 11.6a2.6 2.6 0 0 1 5.2 0c0 1.8-2.6 2.2-2.6 3.8" />
      <circle cx="12" cy="18" r="0.9" fill="currentColor" stroke="none" />
    </Mark>
  )
}

export function StepProposalIcon(props: BrandIconProps) {
  return (
    <Mark {...props}>
      <path d="M7 3.5h7.5L19 8v12.5H7z" />
      <path d="M14 3.5V8h5" />
      <path d="M9.5 12.5h5M9.5 15.5h5M9.5 18h3" />
    </Mark>
  )
}

export function StepKickoffIcon(props: BrandIconProps) {
  return (
    <Mark {...props}>
      <path d="M4 20v-8a8 8 0 0 1 16 0v8" />
      <path d="M4 20h16" />
      <path d="M12 8v8M8.8 12.6L12 16l3.2-3.4" />
    </Mark>
  )
}

const STEP_GLYPHS: Record<string, (props: BrandIconProps) => ReactElement> = {
  discover: StepDiscoverIcon,
  review: StepDiscoverIcon,
  plan: StepPlanIcon,
  proposal: StepProposalIcon,
  design: StepDesignIcon,
  build: StepBuildIcon,
  launch: StepLaunchIcon,
  call: StepCallIcon,
  kickoff: StepKickoffIcon,
}

export function ProcessStepGlyph({ step, ...props }: BrandIconProps & { step: string }) {
  const Glyph = STEP_GLYPHS[step] ?? StepDiscoverIcon
  return <Glyph {...props} />
}
