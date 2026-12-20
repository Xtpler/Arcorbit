import { Suspense, useEffect, useState } from 'react'
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'framer-motion'
import { ArrowUpRight } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link, Outlet, useLocation } from 'react-router-dom'

import {
  RouteErrorBoundary,
  RouteLoadingFallback,
  StatusPage,
} from '@/components/route-load-state'
import { IntroLoader } from '@/components/layout/intro-loader'
import { Breadcrumbs } from '@/components/layout/breadcrumbs'
import { CustomCursor } from '@/components/layout/custom-cursor'
import { ScrollProgress } from '@/components/layout/scroll-progress'
import { SiteBackground } from '@/components/layout/site-background'
import { SiteFooter } from '@/components/layout/site-footer'
import { SiteHeader } from '@/components/layout/site-header'
import { PUBLIC_CONTENT_FALLBACK_EVENT } from '@/lib/content'
import { SITE_URL } from '@/lib/site'
import { supabase } from '@/lib/supabase/client'

const HIDDEN_BREADCRUMB_PATHS = new Set([
  '/',
  '/pricing',
  '/contact',
  '/start-project',
  '/403',
  '/500',
  '/maintenance',
])

export function PublicLayout() {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const reduceMotion = useReducedMotion()
  const siteUrl = SITE_URL
  const [fallbackUsed, setFallbackUsed] = useState(false)
  const [footerVisible, setFooterVisible] = useState(false)
  const floatingAllowed = !(
    pathname === '/start' ||
    pathname.startsWith('/portal') ||
    pathname.startsWith('/admin')
  )
  const maintenanceQuery = useQuery({
    queryKey: ['site-setting', 'maintenance_mode'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('site_settings')
        .select('value')
        .eq('key', 'maintenance_mode')
        .maybeSingle()
      if (error) {
        console.error('Maintenance setting query failed.', error)
        return false
      }
      if (data?.value === true) return true
      return typeof data?.value === 'object' &&
        data.value !== null &&
        !Array.isArray(data.value) &&
        data.value.enabled === true
    },
    initialData: false,
    staleTime: 15_000,
  })

  useEffect(() => {
    const handleFallback = () => setFallbackUsed(true)
    window.addEventListener(PUBLIC_CONTENT_FALLBACK_EVENT, handleFallback)
    return () => window.removeEventListener(PUBLIC_CONTENT_FALLBACK_EVENT, handleFallback)
  }, [])

  useEffect(() => {
    if (!floatingAllowed) return
    const footer = document.querySelector('footer')
    if (!footer) return
    const observer = new IntersectionObserver(
      ([entry]) => setFooterVisible(entry.isIntersecting),
      { threshold: 0.1 },
    )
    observer.observe(footer)
    return () => observer.disconnect()
  }, [floatingAllowed, pathname])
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
        '@type': 'WebSite',
        '@id': `${siteUrl}/#website`,
        name: t('brand.name'),
        url: siteUrl,
        publisher: { '@id': `${siteUrl}/#organization` },
        inLanguage: ['en', 'ar'],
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

  if (maintenanceQuery.data) return <StatusPage status="maintenance" />

  return (
    <div className="relative flex min-h-dvh flex-col">
      <IntroLoader />
      <ScrollProgress />
      <a href="#main-content" className="skip-link">
        {t('a11y.skipToContent')}
      </a>
      <SiteBackground />
      <SiteHeader />
      {!HIDDEN_BREADCRUMB_PATHS.has(pathname) ? <Breadcrumbs /> : null}
      {fallbackUsed ? (
        <p
          role="status"
          className="relative z-10 border-b border-line bg-card px-4 py-2 text-center text-xs text-muted-foreground"
        >
          {t('content.staleNotice')}
        </p>
      ) : null}
      <LayoutGroup id="arcorbit-routes">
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
            <RouteErrorBoundary key={pathname}>
              <Suspense fallback={<RouteLoadingFallback />}>
                <Outlet />
              </Suspense>
            </RouteErrorBoundary>
          </motion.main>
        </AnimatePresence>
      </LayoutGroup>
      <SiteFooter />
      {floatingAllowed && !footerVisible ? (
        <Link
          to="/start"
          className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] end-4 z-40 inline-flex min-h-11 items-center gap-2 rounded-full border border-accent/40 bg-card/95 px-4 text-sm font-medium text-foreground shadow-lg backdrop-blur sm:hidden print:hidden"
        >
          {t('nav.startProject')}
          <ArrowUpRight aria-hidden="true" className="size-4 rtl:-scale-x-100" />
        </Link>
      ) : null}
      <CustomCursor />
    </div>
  )
}
