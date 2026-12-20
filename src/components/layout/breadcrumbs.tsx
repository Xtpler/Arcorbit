import { ChevronRight } from 'lucide-react'
import { useEffect, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router-dom'

import { Container } from '@/components/ui/container'
import { SITE_URL } from '@/lib/site'

interface Crumb {
  label: string
  to: string
}

const SEGMENT_KEYS: Record<string, string> = {
  services: 'nav.services',
  portfolio: 'nav.portfolio',
  process: 'nav.process',
  start: 'nav.startProject',
  about: 'nav.about',
  blog: 'nav.blog',
  privacy: 'footer.privacy',
  terms: 'footer.terms',
  sitemap: 'sitemap.title',
}

function buildCrumbs(pathname: string, t: (key: string) => string): Crumb[] {
  const segments = pathname.split('/').filter(Boolean)
  if (segments.length === 0) return []

  const crumbs: Crumb[] = [{ label: t('breadcrumb.home'), to: '/' }]
  let currentPath = ''

  segments.forEach((segment, index) => {
    currentPath += `/${segment}`
    const key = SEGMENT_KEYS[segment]
    const label =
      index === 0
        ? key
          ? t(key)
          : t('notFound.title')
        : t('breadcrumb.details')
    crumbs.push({ label, to: currentPath })
  })

  return crumbs
}

export function Breadcrumbs() {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const crumbs = useMemo(
    () => buildCrumbs(pathname, (key) => t(key)),
    [pathname, t],
  )

  useEffect(() => {
    if (crumbs.length === 0) return undefined

    const structuredData = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: crumbs.map((crumb, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: crumb.label,
        item: new URL(crumb.to, SITE_URL).toString(),
      })),
    }
    const script = document.createElement('script')
    script.type = 'application/ld+json'
    script.dataset.breadcrumbSchema = 'true'
    script.textContent = JSON.stringify(structuredData).replace(/</g, '\\u003c')
    document.head.appendChild(script)
    return () => script.remove()
  }, [crumbs])

  if (crumbs.length === 0) return null

  return (
    <nav aria-label={t('breadcrumb.label')} className="relative z-10">
      <Container className="py-3">
        <ol className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          {crumbs.map((crumb, index) => {
            const isLast = index === crumbs.length - 1
            return (
              <li key={crumb.to} className="flex items-center gap-1.5">
                {index > 0 ? (
                  <ChevronRight aria-hidden="true" className="size-3 rtl:rotate-180" />
                ) : null}
                {isLast ? (
                  <span aria-current="page" className="text-foreground">
                    {crumb.label}
                  </span>
                ) : (
                  <Link
                    to={crumb.to}
                    className="rounded-sm transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {crumb.label}
                  </Link>
                )}
              </li>
            )
          })}
        </ol>
      </Container>
    </nav>
  )
}
