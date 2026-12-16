import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'framer-motion'
import type { PointerEvent } from 'react'

import { Logo } from '@/components/brand/logo'
import { cn } from '@/lib/utils'

interface GateCoreProps {
  active?: boolean
  className?: string
}

/**
 * The gate core: the logo inside two still orbits. It is the only visual
 * centrepiece, so nothing here loops or pulses.
 */
export function GateCore({ active = false, className }: GateCoreProps) {
  const reduceMotion = useReducedMotion()
  const orbitX = useSpring(useMotionValue(0), { stiffness: 100, damping: 16 })
  const orbitY = useSpring(useMotionValue(0), { stiffness: 100, damping: 16 })
  const secondOrbitX = useSpring(useMotionValue(0), {
    stiffness: 100,
    damping: 16,
  })
  const secondOrbitY = useSpring(useMotionValue(0), {
    stiffness: 100,
    damping: 16,
  })

  function moveOrbits(event: PointerEvent<HTMLDivElement>) {
    if (reduceMotion || event.pointerType !== 'mouse') {
      return
    }
    const bounds = event.currentTarget.getBoundingClientRect()
    const x = ((event.clientX - bounds.left) / bounds.width - 0.5) * 24
    const y = ((event.clientY - bounds.top) / bounds.height - 0.5) * 24
    orbitX.set(x)
    orbitY.set(y)
    secondOrbitX.set(-x)
    secondOrbitY.set(-y)
  }

  return (
    <div
      aria-hidden="true"
      onPointerMove={moveOrbits}
      onPointerLeave={() => {
        orbitX.set(0)
        orbitY.set(0)
        secondOrbitX.set(0)
        secondOrbitY.set(0)
      }}
      className={cn(
        'relative aspect-square w-36 select-none sm:w-40',
        className,
      )}
    >
      <div className="absolute inset-[18%] rounded-full bg-gate-violet/10 blur-2xl" />

      <motion.svg
        viewBox="0 0 200 200"
        fill="none"
        className="absolute inset-0 size-full"
      >
        <motion.g
          style={{ x: orbitX, y: orbitY }}
        >
          <g
            data-motion-orbit="primary"
            className="gate-orbit-spin"
            style={{ transformOrigin: 'center' }}
          >
            <ellipse
              cx="100"
              cy="100"
              rx="91"
              ry="31"
              transform="rotate(34 100 100)"
              stroke="var(--color-gate-violet)"
              strokeWidth="1.2"
              opacity=".55"
            />
          </g>
        </motion.g>
        <motion.g
          style={{ x: secondOrbitX, y: secondOrbitY }}
        >
          <g
            className="gate-orbit-spin-reverse"
            style={{ transformOrigin: 'center' }}
          >
            <ellipse
              cx="100"
              cy="100"
              rx="91"
              ry="31"
              transform="rotate(-34 100 100)"
              stroke="var(--color-quantum-cyan)"
              strokeWidth="1.2"
              opacity=".42"
            />
          </g>
        </motion.g>
      </motion.svg>

      <div
        className={cn(
          'absolute inset-[30%] flex items-center justify-center rounded-full border bg-background transition-colors duration-300',
          active ? 'border-gate-violet/50' : 'border-line',
        )}
      >
        <Logo className="size-12 sm:size-14" />
      </div>
    </div>
  )
}
