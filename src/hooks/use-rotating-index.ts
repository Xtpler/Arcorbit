import { useEffect, useState } from 'react'

/**
 * Cycles through `length` items on an interval while `enabled` is true.
 * Used for the animated placeholder inside the Idea Gate input.
 */
export function useRotatingIndex(
  length: number,
  intervalMs = 2800,
  enabled = true,
): number {
  const [index, setIndex] = useState(0)
  const safeLength = Math.max(length, 1)

  useEffect(() => {
    if (!enabled || safeLength <= 1) {
      return undefined
    }

    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % safeLength)
    }, intervalMs)

    return () => window.clearInterval(timer)
  }, [enabled, intervalMs, safeLength])

  return index % safeLength
}
