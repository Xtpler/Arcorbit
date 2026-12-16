import {
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
} from 'framer-motion'

export function ScrollProgress() {
  const { scrollYProgress } = useScroll()
  const reduceMotion = useReducedMotion()
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 120,
    damping: 30,
    mass: 0.2,
  })

  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-[70] h-0.5 origin-left bg-gate-violet rtl:origin-right"
      style={{ scaleX: reduceMotion ? scrollYProgress : smoothProgress }}
    />
  )
}
