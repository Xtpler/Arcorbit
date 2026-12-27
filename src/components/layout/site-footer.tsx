import { MessageCircle, Send } from 'lucide-react'
import type { ComponentType } from 'react'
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

function FooterLinkGroup({
  title,
  items,
}: {
  title: string
  items: NavItem[]
}) {
  const { t } = useTranslation()

  return (
    <div>
      <h2 className="mb-5 text-[13px] font-semibold uppercase tracking-[0.08em] text-accent dark:text-accent rtl:normal-case rtl:tracking-normal">
        {title}
      </h2>
      <ul className="flex flex-col gap-3">
        {items.map((item) => (
          <li key={item.to}>
            <Link
              to={item.to}
              className="inline-flex min-h-6 items-center text-[15px] leading-[1.6] text-muted-foreground underline decoration-transparent underline-offset-4 transition-[color,text-decoration-color] duration-150 hover:text-accent hover:decoration-current focus-visible:text-accent focus-visible:decoration-current focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background dark:hover:text-accent dark:focus-visible:text-accent"
            >
              {t(item.labelKey)}
            </Link>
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
  children: React.ReactNode
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      title={label}
      className="inline-flex size-10 items-center justify-center rounded-full border border-line text-muted-foreground transition-[color,border-color] duration-150 hover:border-accent hover:text-accent focus-visible:border-accent focus-visible:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background dark:hover:border-accent dark:hover:text-accent dark:focus-visible:border-accent dark:focus-visible:text-accent"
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
  const year = COPYRIGHT_YEAR

  const email = (settings?.email?.trim() || CONTACT_EMAIL_FALLBACK).toLowerCase()

  const socials = SOCIAL_KEYS.flatMap((key) => {
    const href = getEnabledSocialUrl(settings?.socialLinks?.[key])
    if (!href) return []
    return [{ key, href, label: SOCIAL_LABELS[key], Icon: SOCIAL_ICONS[key] }]
  })

  return (
    <footer className="border-t border-line bg-card-strong">
      <Container className="pb-8 pt-16">
        <div className="grid grid-cols-1 items-start gap-8 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1fr] lg:gap-x-12">
          <div>
            <Link
              to="/"
              className="inline-flex items-center gap-2.5 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              <Logo className="size-9" />
              <span className="text-lg font-bold tracking-[-0.05em] text-foreground rtl:font-semibold rtl:tracking-normal">
                {t('brand.name')}
              </span>
            </Link>

            <p className="mt-4 max-w-[280px] text-[15px] leading-[1.6] text-muted-foreground">
              {t('footer.description')}
            </p>

            <a
              href={`mailto:${email}`}
              className="mt-4 inline-flex min-h-6 items-center text-[15px] leading-[1.6] text-muted-foreground underline decoration-transparent underline-offset-4 transition-[color,text-decoration-color] duration-150 hover:text-accent hover:decoration-current focus-visible:text-accent focus-visible:decoration-current focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background dark:hover:text-accent dark:focus-visible:text-accent"
            >
              {email}
            </a>

            {socials.length > 0 ? (
              <div className="mt-5 flex flex-wrap items-center gap-3">
                {socials.map(({ key, href, label, Icon }) => (
                  <SocialIconLink key={key} href={href} label={label}>
                    <Icon aria-hidden="true" className="size-4" />
                  </SocialIconLink>
                ))}
              </div>
            ) : null}
          </div>

          <FooterLinkGroup title={t('footer.explore')} items={footerExploreItems} />
          <FooterLinkGroup title={t('footer.studio')} items={footerStudioItems} />
          <FooterLinkGroup title={t('footer.legal')} items={footerLegalItems} />
        </div>

        <div className="mt-10 border-t border-line pt-6">
          <p className="text-center text-[14px] text-muted-foreground">
            {t('footer.copyright', { year, brand: t('brand.name') })}
          </p>
        </div>
      </Container>
    </footer>
  )
}
