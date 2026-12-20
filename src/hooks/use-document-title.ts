import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation } from 'react-router-dom'

import { SITE_URL } from '@/lib/site'

const SITE_NAME = 'Arcorbit'

function getDescriptionKey(pathname: string): string {
  if (pathname.startsWith('/portal') || pathname.startsWith('/admin')) {
    return 'seo.privateDescription'
  }

  if (pathname.startsWith('/services')) return 'seo.descriptions.services'
  if (pathname.startsWith('/portfolio')) return 'seo.descriptions.portfolio'
  if (pathname.startsWith('/process')) return 'seo.descriptions.process'
  if (pathname.startsWith('/start')) return 'seo.descriptions.start'
  if (pathname.startsWith('/about')) return 'seo.descriptions.about'
  if (pathname.startsWith('/blog')) return 'seo.descriptions.blog'
  if (pathname.startsWith('/privacy')) return 'seo.descriptions.privacy'
  if (pathname.startsWith('/terms')) return 'seo.descriptions.terms'
  if (pathname.startsWith('/sitemap')) return 'seo.descriptions.sitemap'
  if (pathname === '/') return 'seo.descriptions.home'
  return 'seo.descriptions.notFound'
}

export function useDocumentTitle(
  title?: string,
  description?: string,
  options?: { noIndex?: boolean },
): void {
  const { t, i18n } = useTranslation()
  const { pathname } = useLocation()
  const requestedNoIndex = options?.noIndex

  useEffect(() => {
    const siteName = t('brand.name', { defaultValue: SITE_NAME })
    const tagline = t('brand.tagline')
    const language = i18n.resolvedLanguage === 'ar' ? 'ar' : 'en'
    const canonicalUrl = new URL(pathname, SITE_URL)
    canonicalUrl.searchParams.set('lang', language)
    const resolvedDescription =
      description ?? t(getDescriptionKey(pathname), { defaultValue: tagline })
    const pageTitle = title ? `${title} | ${siteName}` : `${siteName} | ${tagline}`
    const publicPaths = [
      '/',
      '/services',
      '/portfolio',
      '/process',
      '/start',
      '/about',
      '/blog',
      '/privacy',
      '/terms',
      '/sitemap',
    ]
    const isPublicRoute =
      publicPaths.includes(pathname) ||
      pathname.startsWith('/portfolio/') ||
      pathname.startsWith('/blog/')
    const noIndex = requestedNoIndex ?? !isPublicRoute

    document.title = pageTitle
    document.documentElement.lang = language
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr'

    function setMeta(name: string, content: string, property = false): void {
      const selector = property ? `meta[property="${name}"]` : `meta[name="${name}"]`
      let element = document.head.querySelector<HTMLMetaElement>(selector)
      if (!element) {
        element = document.createElement('meta')
        if (property) element.setAttribute('property', name)
        else element.name = name
        document.head.appendChild(element)
      }
      element.content = content
    }

    function setLink(rel: string, href: string, hreflang?: string): void {
      const selector = hreflang
        ? `link[rel="${rel}"][hreflang="${hreflang}"]`
        : `link[rel="${rel}"]`
      let element = document.head.querySelector<HTMLLinkElement>(selector)
      if (!element) {
        element = document.createElement('link')
        element.rel = rel
        if (hreflang) element.hreflang = hreflang
        document.head.appendChild(element)
      }
      element.href = href
    }

    setMeta('description', resolvedDescription)
    setMeta('robots', noIndex ? 'noindex, nofollow' : 'index, follow')
    setMeta('og:title', pageTitle, true)
    setMeta('og:description', resolvedDescription, true)
    setMeta('og:type', pathname.startsWith('/blog/') ? 'article' : 'website', true)
    setMeta('og:url', canonicalUrl.toString(), true)
    setMeta('og:locale', language, true)
    setMeta('twitter:card', 'summary_large_image')
    setMeta('twitter:title', pageTitle)
    setMeta('twitter:description', resolvedDescription)
    setLink('canonical', canonicalUrl.toString())
    setLink(
      'alternate',
      new URL(`${pathname}?lang=en`, SITE_URL).toString(),
      'en',
    )
    setLink(
      'alternate',
      new URL(`${pathname}?lang=ar`, SITE_URL).toString(),
      'ar',
    )
    setLink('alternate', new URL(pathname, SITE_URL).toString(), 'x-default')
  }, [title, description, requestedNoIndex, t, i18n.resolvedLanguage, pathname])
}
