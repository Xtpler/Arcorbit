import { ArrowUpRight, CircleUserRound } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink } from 'react-router-dom'

import { Logo } from '@/components/brand/logo'
import { MobileNav } from '@/components/layout/mobile-nav'
import { ServicesMegaMenu } from '@/components/layout/services-mega-menu'
import { Container } from '@/components/ui/container'
import { LanguageToggle } from '@/components/ui/language-toggle'
import { ThemeToggle } from '@/components/ui/theme-toggle'
import { MagneticButton } from '@/components/ui/magnetic-button'
import { mainNavItems } from '@/lib/navigation'
import { cn } from '@/lib/utils'

export function SiteHeader() {
  const { t } = useTranslation()
  const [isScrolled, setIsScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <header
      className={cn(
        'sticky top-0 z-40 border-b transition-[background-color,border-color] duration-300',
        isScrolled
          ? 'border-line bg-background/95 backdrop-blur-xl'
          : 'border-transparent bg-transparent',
      )}
    >
      <Container className="flex h-16 items-center gap-2 sm:h-18">
        <Link
          to="/"
          aria-label={`${t('brand.name')} | ${t('brand.tagline')}`}
          className="group flex shrink-0 items-center gap-2.5 rounded-button focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          <Logo className="size-9" />
          <span className="text-base font-bold tracking-[-0.05em] sm:text-lg rtl:font-semibold rtl:tracking-normal">
            {t('brand.name')}
          </span>
        </Link>

        <nav
          aria-label={t('nav.primary')}
          className="ms-5 hidden items-center gap-0.5 lg:flex"
        >
          {mainNavItems.map((item) =>
            item.to === '/services' ? (
              <ServicesMegaMenu key={item.to} />
            ) : (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  cn(
                    'relative rounded-button px-3 py-2 text-sm font-medium transition-colors',
                    isActive
                      ? 'text-foreground'
                      : 'text-muted-foreground hover:bg-card hover:text-foreground',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {t(item.labelKey)}
                    <span
                      aria-hidden="true"
                      className={cn(
                        'absolute inset-x-3 -bottom-0.5 h-px rounded-full bg-gate-violet transition-opacity',
                        isActive ? 'opacity-100' : 'opacity-0',
                      )}
                    />
                  </>
                )}
              </NavLink>
            ),
          )}
        </nav>

        <div className="ms-auto flex items-center gap-1">
          <LanguageToggle />
          <ThemeToggle />
          <Link
            to="/portal/login"
            aria-label={t('portal.dashboard')}
            className="inline-flex size-10 items-center justify-center rounded-button text-muted-foreground transition-colors hover:bg-card hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <CircleUserRound aria-hidden="true" className="size-5" />
          </Link>
          <MagneticButton
            asChild
            size="sm"
            className="ms-1 hidden sm:inline-flex"
            wrapperClassName="ms-1 hidden sm:inline-flex"
          >
            <Link to="/start">
              {t('nav.startProject')}
              <ArrowUpRight
                aria-hidden="true"
                className="size-4 rtl:-scale-x-100"
              />
            </Link>
          </MagneticButton>
          <MobileNav />
        </div>
      </Container>
    </header>
  )
}
