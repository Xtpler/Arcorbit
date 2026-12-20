import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

import { Container } from '@/components/ui/container'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { useLanguage } from '@/hooks/use-language'
import { fallbackBlogPosts } from '@/data/fallback/blog-posts'
import { fallbackPublicContent } from '@/data/fallback/public-content'

interface SitemapLink {
  label: string
  to: string
}

export function SitemapPage() {
  const { t } = useTranslation()
  const { language } = useLanguage()
  useDocumentTitle(t('sitemap.title'), t('seo.descriptions.sitemap'))

  const groups: { key: string; links: SitemapLink[] }[] = [
    {
      key: 'studio',
      links: [
        { label: t('nav.home'), to: '/' },
        { label: t('nav.about'), to: '/about' },
        { label: t('nav.process'), to: '/process' },
        { label: t('nav.startProject'), to: '/start' },
        { label: t('sitemap.title'), to: '/sitemap' },
      ],
    },
    {
      key: 'services',
      links: [{ label: t('sitemap.allServices'), to: '/services' }],
    },
    {
      key: 'work',
      links: [
        { label: t('sitemap.allWork'), to: '/portfolio' },
        ...fallbackPublicContent.portfolio_items.map((item) => ({
          label: language === 'ar' ? item.title_ar : item.title_en,
          to: `/portfolio/${item.slug}`,
        })),
      ],
    },
    {
      key: 'resources',
      links: [
        { label: t('sitemap.allArticles'), to: '/blog' },
        ...fallbackBlogPosts.map((post) => ({
          label: language === 'ar' ? post.title_ar : post.title_en,
          to: `/blog/${post.slug}`,
        })),
      ],
    },
    {
      key: 'legal',
      links: [
        { label: t('footer.privacy'), to: '/privacy' },
        { label: t('footer.terms'), to: '/terms' },
      ],
    },
  ]

  return (
    <section className="py-12 sm:py-16">
      <Container>
        <header className="max-w-2xl">
          <p className="text-sm font-semibold text-accent-text">
            {t('brand.studio')}
          </p>
          <h1 className="display-heading mt-3 font-semibold">
            {t('sitemap.title')}
          </h1>
          <p className="mt-5 text-base leading-relaxed text-muted-foreground sm:text-lg">
            {t('sitemap.description')}
          </p>
        </header>

        <div className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {groups.map((group) => (
            <section key={group.key}>
              <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-foreground/80 rtl:tracking-normal">
                {t(`sitemap.groups.${group.key}`)}
              </h2>
              <ul className="mt-4 space-y-2.5 text-sm">
                {group.links.map((link, index) => (
                  <li key={`${group.key}-${index}`}>
                    <Link
                      to={link.to}
                      className="rounded-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </Container>
    </section>
  )
}
