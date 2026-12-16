import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ChevronDown } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router-dom'

const serviceSlugs = [
  'websites',
  'web-apps',
  'mobile-apps',
  'ecommerce',
  'ui-ux',
  'maintenance',
] as const

export function ServicesMegaMenu() {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const reduceMotion = useReducedMotion()
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const menuId = 'services-mega-menu'
  const isActive = pathname.startsWith('/services')

  useEffect(() => {
    if (!open) return

    function handlePointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((current) => !current)}
        className={`relative inline-flex items-center gap-1.5 rounded-button px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
          isActive || open
            ? 'text-foreground'
            : 'text-muted-foreground hover:bg-card hover:text-foreground'
        }`}
      >
        {t('nav.services')}
        <ChevronDown
          aria-hidden="true"
          className={`size-3.5 transition-transform ${open ? 'rotate-180' : ''}`}
        />
        <span
          aria-hidden="true"
          className={`absolute inset-x-3 -bottom-0.5 h-px rounded-full bg-gate-violet transition-opacity ${
            isActive ? 'opacity-100' : 'opacity-0'
          }`}
        />
      </button>

      <AnimatePresence initial={false}>
        {open ? (
          <motion.div
            id={menuId}
            initial={reduceMotion ? false : { opacity: 0, clipPath: 'circle(0% at 50% 0%)' }}
            animate={{ opacity: 1, clipPath: 'circle(150% at 50% 0%)' }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, clipPath: 'circle(0% at 50% 0%)' }}
            transition={{ duration: reduceMotion ? 0 : 0.32, ease: 'easeOut' }}
            className="absolute start-0 top-full z-50 mt-4 w-[min(48rem,calc(100vw-2rem))] overflow-hidden rounded-card border border-line bg-void p-5 text-white shadow-2xl sm:p-6"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 640 240"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 h-full w-full text-violet-300/[0.08]"
            >
              <path
                d="M72 240V150C72 57 164 10 320 10s248 47 248 140v90"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
              />
            </svg>
            <div className="relative flex items-center justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <h2 className="font-semibold">{t('servicesPage.title')}</h2>
                <p className="mt-1 text-xs text-white/55">{t('servicesPage.description')}</p>
              </div>
              <Link
                to="/services"
                onClick={() => setOpen(false)}
                className="shrink-0 rounded-button px-3 py-2 text-xs font-medium text-violet-200 transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300"
              >
                {t('actions.viewAll')}
              </Link>
            </div>
            <nav aria-label={t('nav.services')} className="relative mt-3">
              <ul className="grid gap-1 sm:grid-cols-2">
                {serviceSlugs.map((slug, index) => (
                  <li key={slug}>
                    <Link
                      to={`/start?service=${encodeURIComponent(slug)}`}
                      onClick={() => setOpen(false)}
                      className="group flex min-h-16 items-center gap-3 rounded-button px-3 py-2.5 transition-colors hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300"
                    >
                      <span className="w-7 shrink-0 font-mono text-xs text-violet-200/65">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-medium text-white/90 group-hover:text-white">
                          {t(`servicesPage.gates.${slug}.title`)}
                        </span>
                        <span className="mt-0.5 block truncate text-xs text-white/55">
                          {t(`servicesPage.gates.${slug}.description`)}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}
