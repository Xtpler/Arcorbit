import { Suspense, useEffect } from 'react'
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { Outlet, useLocation } from 'react-router-dom'

import {
  RouteErrorBoundary,
  RouteLoadFailure,
  RouteLoadingFallback,
} from '@/components/route-load-state'
import { IntroLoader } from '@/components/layout/intro-loader'
import { CustomCursor } from '@/components/layout/custom-cursor'
import { ScrollProgress } from '@/components/layout/scroll-progress'
import { SiteBackground } from '@/components/layout/site-background'
import { SiteFooter } from '@/components/layout/site-footer'
import { SiteHeader } from '@/components/layout/site-header'
import { SITE_URL } from '@/lib/site'

export function PublicLayout() {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const reduceMotion = useReducedMotion()
  const siteUrl = SITE_URL
  useEffect(() => {
    const structuredData = [
      {
        '@context': 'https://schema.org',
        '@type': 'Organization',
        '@id': `${siteUrl}/#organization`,
        name: t('brand.name'),
        url: siteUrl,
        logo: `${siteUrl}/favicon.svg`,
        description: t('seo.descriptions.home'),
      },
      {
        '@context': 'https://schema.org',
        '@type': 'Service',
        '@id': `${siteUrl}/#service`,
        name: t('seo.serviceName'),
        description: t('seo.descriptions.services'),
        provider: { '@id': `${siteUrl}/#organization` },
        url: `${siteUrl}/services`,
      },
    ]
    const script = document.createElement('script')
    script.type = 'application/ld+json'
    script.dataset.siteSchema = 'true'
    script.textContent = JSON.stringify(structuredData).replace(/</g, '\\u003c')
    document.head.appendChild(script)
    return () => script.remove()
  }, [siteUrl, t])

  return (
    <div className="relative flex min-h-dvh flex-col">
      <IntroLoader />
      <ScrollProgress />
      <a href="#main-content" className="skip-link">
        {t('a11y.skipToContent')}
      </a>
      <SiteBackground />
      <SiteHeader />
      <LayoutGroup id="quantum-gate-routes">
        <AnimatePresence mode="sync" initial={false}>
          <motion.main
            key={pathname}
            id="main-content"
            tabIndex={-1}
            className="flex-1 focus:outline-none"
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={{ duration: reduceMotion ? 0.15 : 0.22, ease: 'easeOut' }}
          >
            <RouteErrorBoundary key={pathname} fallback={<RouteLoadFailure />}>
              <Suspense fallback={<RouteLoadingFallback />}>
                <Outlet />
              </Suspense>
            </RouteErrorBoundary>
          </motion.main>
        </AnimatePresence>
      </LayoutGroup>
      <SiteFooter />
      <CustomCursor />
    </div>
  )
}
