import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'framer-motion'
import type { ComponentProps, PointerEvent } from 'react'

import { cn } from '@/lib/utils'

type TiltCardProps = ComponentProps<typeof motion.div>

export function TiltCard({ className, ...props }: TiltCardProps) {
  const reduceMotion = useReducedMotion()
  const rotateX = useSpring(useMotionValue(0), { stiffness: 180, damping: 20 })
  const rotateY = useSpring(useMotionValue(0), { stiffness: 180, damping: 20 })

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    if (reduceMotion || event.pointerType !== 'mouse') {
      return
    }
    const bounds = event.currentTarget.getBoundingClientRect()
    const x = (event.clientX - bounds.left) / bounds.width - 0.5
    const y = (event.clientY - bounds.top) / bounds.height - 0.5
    rotateX.set(y * -3)
    rotateY.set(x * 3)
  }

  return (
    <motion.div
      {...props}
      className={cn('transform-gpu', className)}
      style={{ ...props.style, rotateX, rotateY, transformPerspective: 900 }}
      onPointerMove={handlePointerMove}
      onPointerLeave={(event) => {
        rotateX.set(0)
        rotateY.set(0)
        props.onPointerLeave?.(event)
      }}
    />
  )
}
