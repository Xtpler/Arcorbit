export interface NavItem {
  to: string
  labelKey: string
}

export const mainNavItems: NavItem[] = [
  { to: '/', labelKey: 'nav.home' },
  { to: '/services', labelKey: 'nav.services' },
  { to: '/portfolio', labelKey: 'nav.portfolio' },
  { to: '/process', labelKey: 'nav.process' },
  { to: '/about', labelKey: 'nav.about' },
  { to: '/contact', labelKey: 'nav.contact' },
]

export const footerExploreItems: NavItem[] = [
  { to: '/services', labelKey: 'nav.services' },
  { to: '/portfolio', labelKey: 'nav.portfolio' },
  { to: '/start', labelKey: 'nav.startProject' },
]

export const footerStudioItems: NavItem[] = [
  { to: '/about', labelKey: 'nav.about' },
  { to: '/process', labelKey: 'nav.process' },
  { to: '/blog', labelKey: 'nav.blog' },
  { to: '/sitemap', labelKey: 'footer.sitemap' },
]

export const footerLegalItems: NavItem[] = [
  { to: '/privacy', labelKey: 'footer.privacy' },
  { to: '/terms', labelKey: 'footer.terms' },
]
