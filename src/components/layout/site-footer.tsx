import { MessageCircle, Send } from 'lucide-react'
import { useEffect, useRef, type ComponentType, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

import { Logo } from '@/components/brand/logo'
import { InstagramIcon, LinkedInIcon } from '@/components/brand/social-icons'
import { Container } from '@/components/ui/container'
import {
  footerExploreItems,
  footerLegalItems,
  footerStudioItems,
  type NavItem,
} from '@/lib/navigation'
import {
  CONTACT_EMAIL_FALLBACK,
  getEnabledSocialUrl,
  SOCIAL_KEYS,
  useSiteContactSettings,
  type SocialKey,
} from '@/lib/supabase/site-settings'
import './site-footer.css'

function FooterLinkGroup({
  title,
  items,
  className,
}: {
  title: string
  items: NavItem[]
  className?: string
}) {
  const { t } = useTranslation()

  return (
    <div className={className ? `site-footer-group ${className}` : 'site-footer-group'}>
      <h2 className="site-footer-group-title">{title}</h2>
      <ul>
        {items.map((item) => (
          <li key={item.to}>
            <Link to={item.to}>{t(item.labelKey)}</Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

function SocialIconLink({
  href,
  label,
  children,
}: {
  href: string
  label: string
  children: ReactNode
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      title={label}
    >
      {children}
    </a>
  )
}

type SocialIcon = ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' }>

const SOCIAL_LABELS: Record<SocialKey, string> = {
  instagram: 'Instagram',
  linkedin: 'LinkedIn',
  whatsapp: 'WhatsApp',
  telegram: 'Telegram',
}

const SOCIAL_ICONS: Record<SocialKey, SocialIcon> = {
  instagram: InstagramIcon,
  linkedin: LinkedInIcon,
  whatsapp: MessageCircle,
  telegram: Send,
}

const COPYRIGHT_YEAR = Math.max(2027, new Date().getFullYear())

export function SiteFooter() {
  const { t } = useTranslation()
  const { data: settings } = useSiteContactSettings()
  const footerRef = useRef<HTMLElement>(null)
  const year = COPYRIGHT_YEAR

  useEffect(() => {
    const footer = footerRef.current
    if (!footer || typeof IntersectionObserver === 'undefined') return undefined
    const observer = new IntersectionObserver(
      ([entry]) => {
        footer.classList.toggle('is-in-view', entry.isIntersecting)
      },
      { threshold: 0.05 },
    )
    observer.observe(footer)
    return () => observer.disconnect()
  }, [])

  const email = (settings?.email?.trim() || CONTACT_EMAIL_FALLBACK).toLowerCase()

  const socials = SOCIAL_KEYS.flatMap((key) => {
    const href = getEnabledSocialUrl(settings?.socialLinks?.[key])
    if (!href) return []
    return [{ key, href, label: SOCIAL_LABELS[key], Icon: SOCIAL_ICONS[key] }]
  })

  return (
    <footer ref={footerRef} className="site-footer border-t border-line bg-card-strong">
      <Container className="site-footer-inner">
        <div className="site-footer-grid">
          <div className="site-footer-brand">
            <div className="site-footer-scene" aria-hidden="true">
              <div className="site-footer-arch site-footer-arch--back" />
              <div className="site-footer-arch site-footer-arch--mid" />
              <div className="site-footer-arch site-footer-arch--front" />
              <div className="site-footer-orbit" />
              <div className="site-footer-floor" />
            </div>
            <div className="site-footer-brand-content">
              <Link
                to="/"
                className="site-footer-brand-link focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                <Logo className="size-8" />
                <span className="text-base font-bold tracking-[-0.05em] text-foreground rtl:font-semibold rtl:tracking-normal">
                  {t('brand.name')}
                </span>
              </Link>

              <p className="site-footer-description">{t('footer.description')}</p>

              <div className="site-footer-contact">
                <a href={`mailto:${email}`}>{email}</a>
                {socials.length > 0 ? (
                  <div className="site-footer-socials">
                    {socials.map(({ key, href, label, Icon }) => (
                      <SocialIconLink key={key} href={href} label={label}>
                        <Icon aria-hidden="true" className="size-4" />
                      </SocialIconLink>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
          </div>

          <FooterLinkGroup title={t('footer.explore')} items={footerExploreItems} />
          <FooterLinkGroup title={t('footer.studio')} items={footerStudioItems} />
          <FooterLinkGroup
            title={t('footer.legal')}
            items={footerLegalItems}
            className="site-footer-group--legal"
          />
        </div>

        <div className="site-footer-bottom">
          <p>{t('footer.copyright', { year, brand: t('brand.name') })}</p>
        </div>
      </Container>
    </footer>
  )
}
