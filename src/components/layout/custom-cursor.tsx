import { motion, useMotionValue, useReducedMotion, useSpring } from 'framer-motion'
import { useEffect, useState } from 'react'

export function CustomCursor() {
  const reduceMotion = useReducedMotion()
  const pointerX = useSpring(useMotionValue(-100), { stiffness: 700, damping: 45 })
  const pointerY = useSpring(useMotionValue(-100), { stiffness: 700, damping: 45 })
  const [hovering, setHovering] = useState(false)
  const [overNative, setOverNative] = useState(false)
  const [visible, setVisible] = useState(false)
  const enabled =
    typeof window !== 'undefined' &&
    !reduceMotion &&
    window.matchMedia('(pointer: fine) and (hover: hover)').matches

  useEffect(() => {
    if (!enabled) return undefined

    document.body.classList.add('arcorbit-custom-cursor-enabled')

    function updateTarget(target: EventTarget | null) {
      if (!(target instanceof Element)) {
        setOverNative(false)
        setHovering(false)
        return
      }
      const native = Boolean(target.closest('[data-cursor-native]'))
      setOverNative(native)
      setHovering(
        !native && Boolean(target.closest('a, button, [role="button"]')),
      )
    }

    function movePointer(event: PointerEvent) {
      pointerX.set(event.clientX)
      pointerY.set(event.clientY)
      setVisible(true)
      updateTarget(event.target)
    }

    function updateHover(event: PointerEvent) {
      updateTarget(event.target)
    }

    function hidePointer(event: PointerEvent) {
      if (event.relatedTarget === null) {
        setVisible(false)
        setHovering(false)
        setOverNative(false)
      }
    }

    document.addEventListener('pointermove', movePointer, { passive: true })
    document.addEventListener('pointerover', updateHover)
    document.addEventListener('pointerout', hidePointer)

    return () => {
      document.body.classList.remove('arcorbit-custom-cursor-enabled')
      document.removeEventListener('pointermove', movePointer)
      document.removeEventListener('pointerover', updateHover)
      document.removeEventListener('pointerout', hidePointer)
    }
  }, [enabled, pointerX, pointerY])

  if (!enabled) return null

  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none fixed left-0 top-0 z-[120] size-5 -translate-x-1/2 -translate-y-1/2"
      style={{ x: pointerX, y: pointerY }}
      animate={{
        opacity: visible && !overNative ? 1 : 0,
        scale: hovering ? 1.2 : 1,
      }}
      transition={{ duration: reduceMotion ? 0 : 0.16, ease: 'easeOut' }}
    >
      <span className="absolute inset-0 rounded-full border border-accent-text/45" />
      <span className="absolute left-1/2 top-1/2 size-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent-text/70" />
    </motion.div>
  )
}
