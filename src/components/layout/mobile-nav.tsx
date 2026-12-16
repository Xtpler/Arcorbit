import * as Dialog from '@radix-ui/react-dialog'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowUpRight, Menu, X } from 'lucide-react'
import { useRef, useState, type TouchEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink } from 'react-router-dom'

import { Logo } from '@/components/brand/logo'
import { Button } from '@/components/ui/button'
import { LanguageToggle } from '@/components/ui/language-toggle'
import { ThemeToggle } from '@/components/ui/theme-toggle'
import { cn } from '@/lib/utils'

const menuLinks = [
  { to: '/services', labelKey: 'nav.services' },
  { to: '/portfolio', labelKey: 'nav.portfolio' },
  { to: '/process', labelKey: 'nav.process' },
  { to: '/about', labelKey: 'nav.about' },
  { to: '/blog', labelKey: 'nav.blog' },
  { to: '/portal/login', labelKey: 'portal.dashboard' },
] as const

export function MobileNav() {
  const { t } = useTranslation()
  const reduceMotion = useReducedMotion()
  const [open, setOpen] = useState(false)
  const touchStart = useRef<{ x: number; y: number } | null>(null)

  function handleTouchStart(event: TouchEvent<HTMLDivElement>) {
    const touch = event.touches[0]
    touchStart.current = { x: touch.clientX, y: touch.clientY }
  }

  function handleTouchEnd(event: TouchEvent<HTMLDivElement>) {
    const start = touchStart.current
    const touch = event.changedTouches[0]
    touchStart.current = null
    if (!start || !touch) return

    const deltaX = touch.clientX - start.x
    const deltaY = touch.clientY - start.y
    if (Math.abs(deltaX) > 100 || deltaY > 100) setOpen(false)
  }

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="lg:hidden"
          aria-label={t('nav.openMenu')}
        >
          <Menu aria-hidden="true" className="size-5" />
        </Button>
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-void/90 lg:hidden" />
        <Dialog.Content asChild>
          <motion.div
            initial={reduceMotion ? false : { clipPath: 'circle(0% at 50% 50%)' }}
            animate={{ clipPath: 'circle(150% at 50% 50%)' }}
            exit={reduceMotion ? undefined : { clipPath: 'circle(0% at 50% 50%)' }}
            transition={{
              duration: reduceMotion ? 0 : 0.52,
              ease: [0.22, 1, 0.36, 1],
            }}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="fixed inset-0 z-50 flex h-[100dvh] flex-col overflow-y-auto bg-void px-5 pt-[max(1.25rem,env(safe-area-inset-top))] text-white outline-none sm:px-8 lg:hidden"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 420 820"
              preserveAspectRatio="xMidYMid slice"
              className="pointer-events-none absolute inset-0 h-full w-full text-violet-300/[0.12]"
            >
              <path
                d="M56 820V358C56 188 130 72 210 72s154 116 154 286v462"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
              />
              <path
                d="M102 820V370c0-132 49-220 108-220s108 88 108 220v450"
                fill="none"
                stroke="currentColor"
                strokeWidth="1"
              />
              <ellipse
                cx="210"
                cy="404"
                rx="164"
                ry="58"
                fill="none"
                stroke="currentColor"
                strokeWidth="1"
                transform="rotate(32 210 404)"
              />
              <ellipse
                cx="210"
                cy="404"
                rx="164"
                ry="58"
                fill="none"
                stroke="currentColor"
                strokeWidth="1"
                transform="rotate(-32 210 404)"
              />
            </svg>

            <div className="relative flex min-h-12 shrink-0 items-center justify-between gap-3">
              <Dialog.Title className="flex items-center gap-2.5 text-base font-semibold tracking-tight">
                <Logo className="size-9" />
                {t('brand.name')}
              </Dialog.Title>
              <Dialog.Close asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={t('nav.closeMenu')}
                  className="text-white hover:bg-white/10 hover:text-white"
                >
                  <X aria-hidden="true" className="size-5" />
                </Button>
              </Dialog.Close>
            </div>

            <Dialog.Description className="sr-only">
              {t('nav.mobile')}
            </Dialog.Description>

            <motion.nav
              aria-label={t('nav.mobile')}
              initial={reduceMotion ? false : 'hidden'}
              animate="visible"
              variants={{
                hidden: {},
                visible: {
                  transition: {
                    delayChildren: reduceMotion ? 0 : 0.16,
                    staggerChildren: reduceMotion ? 0 : 0.065,
                  },
                },
              }}
              className="relative mt-8 flex flex-col gap-1 pb-5"
            >
              {menuLinks.map((item, index) => (
                <motion.div
                  key={item.to}
                  variants={{
                    hidden: reduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 },
                    visible: { opacity: 1, y: 0 },
                  }}
                  transition={{ duration: reduceMotion ? 0 : 0.32, ease: 'easeOut' }}
                >
                  <Dialog.Close asChild>
                    <NavLink
                      to={item.to}
                      className={({ isActive }) =>
                        cn(
                          'group relative flex min-h-14 items-center gap-4 rounded-button px-3 py-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300',
                          isActive
                            ? 'bg-white/[0.06] text-white'
                            : 'text-white/65 hover:bg-white/[0.04] hover:text-white',
                        )
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <span
                            aria-hidden="true"
                            className={cn(
                              'absolute inset-y-3 start-0 w-1 rounded-full bg-gate-violet transition-opacity',
                              isActive ? 'opacity-100' : 'opacity-0',
                            )}
                          />
                          <span className="w-9 shrink-0 font-mono text-sm text-violet-200/75">
                            {String(index + 1).padStart(2, '0')}
                          </span>
                          <span className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
                            {t(item.labelKey)}
                          </span>
                        </>
                      )}
                    </NavLink>
                  </Dialog.Close>
                </motion.div>
              ))}
            </motion.nav>

            <div className="sticky bottom-0 z-10 mt-auto border-t border-white/10 bg-void pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
              <Dialog.Close asChild>
                <Button asChild size="lg" className="min-h-14 w-full">
                  <Link to="/start">
                    {t('nav.startProject')}
                    <ArrowUpRight
                      aria-hidden="true"
                      className="size-4 rtl:-scale-x-100"
                    />
                  </Link>
                </Button>
              </Dialog.Close>

              <div className="mt-3 grid grid-cols-2 gap-3">
                <LanguageToggle
                  showLabel
                  className="min-h-12 w-full justify-center text-white/85 hover:bg-white/10 hover:text-white"
                />
                <ThemeToggle
                  showLabel
                  className="min-h-12 w-full justify-center text-white/85 hover:bg-white/10 hover:text-white"
                />
              </div>
            </div>
          </motion.div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
