export interface NavItem {
  to: string
  labelKey: string
}

export const mainNavItems: NavItem[] = [
  { to: '/services', labelKey: 'nav.services' },
  { to: '/portfolio', labelKey: 'nav.portfolio' },
  { to: '/process', labelKey: 'nav.process' },
  { to: '/start', labelKey: 'nav.startProject' },
  { to: '/about', labelKey: 'nav.about' },
  { to: '/blog', labelKey: 'nav.blog' },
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
]

export const footerLegalItems: NavItem[] = [
  { to: '/privacy', labelKey: 'footer.privacy' },
  { to: '/terms', labelKey: 'footer.terms' },
]
