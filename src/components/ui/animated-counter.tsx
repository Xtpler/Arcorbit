import { useInView, useReducedMotion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'

interface AnimatedCounterProps {
  value: number
  label: string
}

export function AnimatedCounter({ value, label }: AnimatedCounterProps) {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { once: true, amount: 0.6 })
  const reduceMotion = useReducedMotion()
  const [count, setCount] = useState(reduceMotion ? value : 0)

  useEffect(() => {
    if (!inView) {
      return undefined
    }
    if (reduceMotion) {
      const frame = window.requestAnimationFrame(() => setCount(value))
      return () => window.cancelAnimationFrame(frame)
    }

    let frame = 0
    const startedAt = performance.now()
    const duration = 900
    function tick(now: number) {
      const progress = Math.min(1, (now - startedAt) / duration)
      const eased = 1 - (1 - progress) ** 3
      setCount(Math.round(value * eased))
      if (progress < 1) {
        frame = window.requestAnimationFrame(tick)
      }
    }
    frame = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(frame)
  }, [inView, reduceMotion, value])

  return (
    <div ref={ref} className="rounded-card border border-line bg-card px-4 py-3 text-center">
      <p className="text-2xl font-semibold tabular-nums text-quantum-cyan">
        {count}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">{label}</p>
    </div>
  )
}
