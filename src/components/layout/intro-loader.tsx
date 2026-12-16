import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

const SESSION_KEY = 'qg-intro-seen'

function hasSeenIntro(): boolean {
  try {
    return window.sessionStorage.getItem(SESSION_KEY) === 'true'
  } catch {
    return false
  }
}

function markIntroSeen() {
  try {
    window.sessionStorage.setItem(SESSION_KEY, 'true')
  } catch {
    // The animation still completes when session storage is disabled.
  }
}

export function IntroLoader() {
  const { t } = useTranslation()
  const reduceMotion = useReducedMotion()
  const [visible, setVisible] = useState(() => !hasSeenIntro())
  const [opening, setOpening] = useState(false)

  useEffect(() => {
    if (!visible) {
      return undefined
    }
    const openTimer = window.setTimeout(
      () => setOpening(true),
      reduceMotion ? 100 : 1120,
    )
    let finished = false
    const finish = () => {
      if (finished) return
      finished = true
      markIntroSeen()
      setVisible(false)
    }
    const closeTimer = window.setTimeout(finish, reduceMotion ? 350 : 1500)
    const hardTimeout = window.setTimeout(finish, 2200)

    return () => {
      window.clearTimeout(openTimer)
      window.clearTimeout(closeTimer)
      window.clearTimeout(hardTimeout)
    }
  }, [reduceMotion, visible])

  return (
    <AnimatePresence>
      {visible ? (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={t('intro.label')}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-background"
          exit={{ opacity: 0 }}
          transition={{ duration: reduceMotion ? 0.15 : 0.3, ease: 'easeOut' }}
        >
          <button
            type="button"
            onClick={() => {
              markIntroSeen()
              setVisible(false)
            }}
            className="absolute end-5 top-5 rounded-button border border-line px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {t('intro.skip')}
          </button>

          <div className="relative size-56 sm:size-64" aria-hidden="true">
            <svg viewBox="0 0 200 200" fill="none" className="size-full">
              <defs>
                <linearGradient id="intro-gate-gradient" x1="30" y1="25" x2="170" y2="175">
                  <stop stopColor="var(--color-gate-violet)" />
                  <stop offset="1" stopColor="var(--color-quantum-cyan)" />
                </linearGradient>
              </defs>
              <motion.ellipse
                cx="100"
                cy="100"
                rx="86"
                ry="30"
                stroke="var(--color-gate-violet)"
                strokeWidth="1.5"
                initial={reduceMotion ? false : { opacity: 0, scale: 0.65, rotate: -55 }}
                animate={{ opacity: 0.75, scale: 1, rotate: 0 }}
                transition={{ duration: 0.55, delay: reduceMotion ? 0 : 0.25, ease: 'easeOut' }}
              />
              <motion.ellipse
                cx="100"
                cy="100"
                rx="86"
                ry="30"
                stroke="var(--color-quantum-cyan)"
                strokeWidth="1.5"
                initial={reduceMotion ? false : { opacity: 0, scale: 0.65, rotate: 55 }}
                animate={{ opacity: 0.65, scale: 1, rotate: 0 }}
                transition={{ duration: 0.55, delay: reduceMotion ? 0 : 0.35, ease: 'easeOut' }}
              />
              <motion.path
                d="M100 24C62 24 33 53 33 91v78"
                stroke="url(#intro-gate-gradient)"
                strokeLinecap="round"
                strokeWidth="4"
                style={{ transformOrigin: '100px 169px' }}
                initial={reduceMotion ? false : { scaleY: 0.08, opacity: 0 }}
                animate={{
                  scaleY: 1,
                  opacity: opening ? 0.35 : 1,
                  x: opening && !reduceMotion ? -14 : 0,
                }}
                transition={{ duration: reduceMotion ? 0.2 : 0.65, ease: 'easeOut' }}
              />
              <motion.path
                d="M100 24c38 0 67 29 67 67v78"
                stroke="url(#intro-gate-gradient)"
                strokeLinecap="round"
                strokeWidth="4"
                style={{ transformOrigin: '100px 169px' }}
                initial={reduceMotion ? false : { scaleY: 0.08, opacity: 0 }}
                animate={{
                  scaleY: 1,
                  opacity: opening ? 0.35 : 1,
                  x: opening && !reduceMotion ? 14 : 0,
                }}
                transition={{ duration: reduceMotion ? 0.2 : 0.65, ease: 'easeOut' }}
              />
              <motion.circle
                cx="100"
                cy="100"
                r="14"
                fill="url(#intro-gate-gradient)"
                initial={reduceMotion ? false : { opacity: 0, scale: 0.25 }}
                animate={{ opacity: opening ? 0.28 : 1, scale: 1 }}
                transition={{ duration: 0.35, delay: reduceMotion ? 0 : 0.65 }}
              />
            </svg>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}
