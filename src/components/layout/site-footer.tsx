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

const CURRENT_YEAR = Math.max(2027, new Date().getFullYear())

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
      <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-foreground/80 rtl:tracking-normal">
        {title}
      </h2>
      <ul className="mt-4 space-y-2.5">
        {items.map((item) => (
          <li key={item.to}>
            <Link
              to={item.to}
              className="text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              {t(item.labelKey)}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function SiteFooter() {
  const { t } = useTranslation()

  return (
    <footer className="border-t border-line bg-surface/40">
      <Container className="py-10 sm:py-12">
        <div className="grid grid-cols-2 gap-x-8 gap-y-8 lg:grid-cols-4 lg:gap-10">
          <div className="col-span-2 lg:col-span-1">
            <Link
              to="/"
              className="inline-flex items-center gap-2.5 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              <Logo className="size-9" />
              <span className="text-lg font-semibold tracking-tight">
                {t('brand.name')}
              </span>
            </Link>
            <p className="mt-3 max-w-full truncate text-sm text-muted-foreground">
              {t('footer.description')}
            </p>
          </div>

          <FooterLinkGroup title={t('footer.explore')} items={footerExploreItems} />
          <FooterLinkGroup title={t('footer.studio')} items={footerStudioItems} />
          <FooterLinkGroup title={t('footer.legal')} items={footerLegalItems} />
        </div>

        <div className="mt-8 border-t border-line pt-5 text-xs text-muted-foreground">
          <p className="text-center">
            © {CURRENT_YEAR} <bdi>{t('brand.name')}</bdi>.{' '}
            {t('footer.rights')}
          </p>
        </div>
      </Container>
    </footer>
  )
}
