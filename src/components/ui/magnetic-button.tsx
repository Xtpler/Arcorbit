import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'framer-motion'
import type { ComponentProps, PointerEvent } from 'react'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface MagneticButtonProps extends ComponentProps<typeof Button> {
  wrapperClassName?: string
}

export function MagneticButton({
  className,
  wrapperClassName,
  ...props
}: MagneticButtonProps) {
  const reduceMotion = useReducedMotion()
  const x = useSpring(useMotionValue(0), { stiffness: 260, damping: 18 })
  const y = useSpring(useMotionValue(0), { stiffness: 260, damping: 18 })

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    if (reduceMotion || event.pointerType !== 'mouse') {
      return
    }
    const bounds = event.currentTarget.getBoundingClientRect()
    x.set((event.clientX - (bounds.left + bounds.width / 2)) * 0.12)
    y.set((event.clientY - (bounds.top + bounds.height / 2)) * 0.18)
  }

  return (
    <motion.div
      className={cn('inline-flex', wrapperClassName)}
      style={{ x, y }}
      whileHover={reduceMotion ? undefined : { scale: 1.035 }}
      whileTap={reduceMotion ? undefined : { scale: 0.97 }}
      onPointerMove={handlePointerMove}
      onPointerLeave={() => {
        x.set(0)
        y.set(0)
      }}
    >
      <Button {...props} className={className} />
    </motion.div>
  )
}
