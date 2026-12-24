import { MessageCircle, Send } from 'lucide-react'
import type { ComponentType, SVGProps } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

import { Logo } from '@/components/brand/logo'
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
  resolveSocialHref,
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
      <h2 className="mb-5 text-[13px] font-semibold uppercase tracking-[0.08em] text-cyan-deep dark:text-cyan rtl:normal-case rtl:tracking-normal">
        {title}
      </h2>
      <ul className="flex flex-col gap-3">
        {items.map((item) => (
          <li key={item.to}>
            <Link
              to={item.to}
              className="inline-flex min-h-6 items-center text-[15px] leading-[1.6] text-muted-foreground underline decoration-transparent underline-offset-4 transition-[color,text-decoration-color] duration-150 hover:text-cyan-deep hover:decoration-current focus-visible:text-cyan-deep focus-visible:decoration-current focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background dark:hover:text-cyan dark:focus-visible:text-cyan"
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
      className="inline-flex size-10 items-center justify-center rounded-full border border-line text-muted-foreground transition-[color,border-color] duration-150 hover:border-cyan-deep hover:text-cyan-deep focus-visible:border-cyan-deep focus-visible:text-cyan-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background dark:hover:border-cyan dark:hover:text-cyan dark:focus-visible:border-cyan dark:focus-visible:text-cyan"
    >
      {children}
    </a>
  )
}

const CURRENT_YEAR = new Date().getFullYear()

export function SiteFooter() {
  const { t, i18n } = useTranslation()
  const { data: settings } = useSiteContactSettings()
  const isArabic = i18n.language?.startsWith('ar')
  const year = new Intl.NumberFormat(isArabic ? 'ar-u-nu-arab' : 'en-US', {
    useGrouping: false,
  }).format(CURRENT_YEAR)

  const email = settings?.email?.trim() || CONTACT_EMAIL_FALLBACK

  const InstagramIcon = (props: SVGProps<SVGSVGElement>) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><rect x="3" y="3" width="18" height="18" rx="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg>
  )
  const LinkedInIcon = (props: SVGProps<SVGSVGElement>) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"/><rect x="2" y="9" width="4" height="12"/><circle cx="4" cy="4" r="2"/></svg>
  )

  const socialDefs: Array<{ key: SocialKey; label: string; icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' }> }> = [
    { key: 'instagram', label: 'Instagram', icon: InstagramIcon },
    { key: 'linkedin', label: 'LinkedIn', icon: LinkedInIcon },
    { key: 'whatsapp', label: 'WhatsApp', icon: MessageCircle },
    { key: 'telegram', label: 'Telegram', icon: Send },
  ]

  const socials = socialDefs.flatMap(({ key, label, icon }) => {
    const raw = settings?.socialLinks?.[key]
    if (!raw?.enabled) return []
    const href = resolveSocialHref(key, raw.url)
    if (!getEnabledSocialUrl({ ...raw, url: href })) return []
    return [{ href, label, icon }]
  })

  return (
    <footer className="bg-card-strong dark:bg-[color-mix(in_srgb,var(--background)_85%,black)]">
      <div aria-hidden="true" className="h-px w-full bg-gradient-to-r from-gate-violet/60 to-cyan/60" />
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
              className="mt-4 inline-flex min-h-6 items-center text-[15px] leading-[1.6] text-muted-foreground underline decoration-transparent underline-offset-4 transition-[color,text-decoration-color] duration-150 hover:text-cyan-deep hover:decoration-current focus-visible:text-cyan-deep focus-visible:decoration-current focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background dark:hover:text-cyan dark:focus-visible:text-cyan"
            >
              {email}
            </a>

            {socials.length > 0 ? (
              <div className="mt-5 flex flex-wrap items-center gap-3">
                {socials.map(({ href, label, icon: Icon }) => (
                  <SocialIconLink key={label} href={href} label={label}>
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
            <span aria-hidden="true">© </span>
            {t('footer.copyright', { year, brand: t('brand.name') })}
          </p>
        </div>
      </Container>
    </footer>
  )
}
