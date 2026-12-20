import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'framer-motion'
import { useEffect, useRef, useState, type PointerEvent } from 'react'

import { Logo } from '@/components/brand/logo'
import { cn } from '@/lib/utils'

interface GateCoreProps {
  active?: boolean
  className?: string
}

const PARTICLES = [
  { left: '18%', top: '22%', size: 2, delay: 0 },
  { left: '76%', top: '28%', size: 2, delay: 0.8 },
  { left: '68%', top: '74%', size: 3, delay: 1.4 },
]

export function GateCore({ active = false, className }: GateCoreProps) {
  const reduceMotion = useReducedMotion()
  const rootRef = useRef<HTMLDivElement>(null)
  const [inView, setInView] = useState(true)

  const orbitX = useSpring(useMotionValue(0), { stiffness: 100, damping: 18 })
  const orbitY = useSpring(useMotionValue(0), { stiffness: 100, damping: 18 })

  useEffect(() => {
    const node = rootRef.current
    if (!node || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0.1 },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  function moveOrbit(event: PointerEvent<HTMLDivElement>) {
    if (reduceMotion || event.pointerType !== 'mouse') return
    const bounds = event.currentTarget.getBoundingClientRect()
    const x = ((event.clientX - bounds.left) / bounds.width - 0.5) * 18
    const y = ((event.clientY - bounds.top) / bounds.height - 0.5) * 18
    orbitX.set(x)
    orbitY.set(y)
  }

  function resetOrbit() {
    orbitX.set(0)
    orbitY.set(0)
  }

  const animateOrbit = !reduceMotion && inView

  return (
    <div
      ref={rootRef}
      onPointerMove={moveOrbit}
      onPointerLeave={resetOrbit}
      className={cn('relative mx-auto aspect-square w-44 sm:w-52', className)}
    >
      <div className="pointer-events-none absolute inset-x-6 -bottom-2 h-10 rounded-full bg-gate-violet/25 blur-2xl" />

      <motion.div
        aria-hidden="true"
        className="absolute inset-0 rounded-full border border-violet-400/25"
        style={{ x: orbitX, y: orbitY }}
      >
        <motion.div
          className="absolute inset-0"
          animate={animateOrbit ? { rotate: 360 } : undefined}
          transition={animateOrbit ? { duration: 18, ease: 'linear', repeat: Infinity } : undefined}
        >
          <span className="absolute left-1/2 top-0 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-cyan shadow-[0_0_10px_rgba(34,211,238,0.9)]" />
        </motion.div>
      </motion.div>

      <div className="absolute inset-[22%] rounded-full bg-gate-violet/20 blur-2xl" />

      <div className="absolute inset-[18%] flex items-center justify-center rounded-full border border-[#1F2335] bg-[#0C0E18] shadow-[0_0_0_1px_rgba(124,58,237,0.2),0_12px_40px_rgba(124,58,237,0.22)]">
        <Logo className="size-12 sm:size-14" />
      </div>

      {!reduceMotion
        ? PARTICLES.slice(0, 40).map((particle, index) => (
            <motion.span
              key={index}
              aria-hidden="true"
              className="absolute rounded-full bg-cyan/60"
              style={{
                left: particle.left,
                top: particle.top,
                width: particle.size,
                height: particle.size,
              }}
              animate={
                animateOrbit
                  ? { opacity: [0.15, 0.55, 0.15], y: [0, -4, 0] }
                  : { opacity: 0.2, y: 0 }
              }
              transition={
                animateOrbit
                  ? { duration: 4.5, delay: particle.delay, repeat: Infinity, ease: 'easeInOut' }
                  : { duration: 0 }
              }
            />
          ))
        : null}

      <span className="sr-only">{active ? 'Arcorbit Gate active' : 'Arcorbit Gate'}</span>
    </div>
  )
}
