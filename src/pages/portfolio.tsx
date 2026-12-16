import { motion } from 'framer-motion'
import { ArrowLeft, ArrowUpRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router-dom'

import { ContentState } from '@/components/content/content-state'
import { GateArtwork } from '@/components/brand/gate-artwork'
import { Container } from '@/components/ui/container'
import { Reveal } from '@/components/ui/reveal'
import { TiltCard } from '@/components/ui/tilt-card'
import { useLanguage } from '@/hooks/use-language'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { usePublishedContent } from '@/lib/content'

export function PortfolioPage() {
  const { t } = useTranslation()
  const { language } = useLanguage()
  const { slug } = useParams()
  const portfolio = usePublishedContent('portfolio_items')
  const selected = portfolio.data?.find((item) => item.slug === slug)
  useDocumentTitle(
    selected
      ? language === 'ar'
        ? selected.title_ar
        : selected.title_en
      : t('nav.portfolio'),
    selected
      ? language === 'ar'
        ? selected.description_ar
        : selected.description_en
      : undefined,
  )

  const isEmpty =
    portfolio.isSuccess &&
    (slug ? selected === undefined : portfolio.data.length === 0)

  return (
    <section className="relative py-12 sm:py-16">
      <Container>
        <Reveal>
          <div className="mb-8 max-w-3xl">
            <h1 className="display-heading font-semibold">
              {selected
                ? language === 'ar'
                  ? selected.title_ar
                  : selected.title_en
                : t('nav.portfolio')}
            </h1>
            <p className="mt-4 text-base leading-relaxed text-muted-foreground">
              {selected
                ? language === 'ar'
                  ? selected.description_ar
                  : selected.description_en
                : t('content.portfolioDescription')}
            </p>
          </div>
        </Reveal>

        <ContentState
          loading={portfolio.isPending}
          error={portfolio.isError}
          empty={isEmpty}
        />

        {slug && selected ? (
          <motion.article
            layoutId={`portfolio-gate-${selected.slug}`}
            className="rounded-card border border-line bg-card p-5 sm:p-8"
          >
            <Link
              to="/portfolio"
              className="mb-6 inline-flex items-center gap-2 text-sm text-accent-text hover:text-foreground"
            >
              <ArrowLeft aria-hidden="true" className="size-4 rtl:-scale-x-100" />
              {t('content.backPortfolio')}
            </Link>
            {selected.image_url ? (
              <img
                src={selected.image_url}
                alt={language === 'ar' ? selected.title_ar : selected.title_en}
                className="mb-6 max-h-[34rem] w-full rounded-button object-cover"
                loading="eager"
                decoding="async"
              />
            ) : (
              <GateArtwork
                label={t('artwork.alt', {
                  title: language === 'ar' ? selected.title_ar : selected.title_en,
                })}
                className="mb-6 max-h-[34rem]"
              />
            )}
            <p className="mt-4 max-w-3xl text-base leading-relaxed text-muted-foreground">
              {language === 'ar'
                ? selected.description_ar
                : selected.description_en}
            </p>
          </motion.article>
        ) : null}

        {!slug && portfolio.data && portfolio.data.length > 0 ? (
          <div className="grid gap-5 md:grid-cols-2">
            {portfolio.data.map((project, index) => {
              const title =
                language === 'ar' ? project.title_ar : project.title_en
              return (
                <Reveal key={project.id} delay={index * 0.04}>
                  <TiltCard className="h-full rounded-card">
                    <Link
                      to={`/portfolio/${project.slug}`}
                      aria-label={`${t('content.projectDetails')}: ${title}`}
                      className="block h-full rounded-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <motion.article
                        layoutId={`portfolio-gate-${project.slug}`}
                        className="group h-full overflow-hidden rounded-card border border-line bg-card transition-colors hover:border-line-strong"
                      >
                        <div className="p-4 sm:p-5">
                          {project.image_url ? (
                            <img
                              src={project.image_url}
                              alt={title}
                              loading="lazy"
                              decoding="async"
                              className="mb-4 aspect-video w-full rounded-button object-cover"
                            />
                          ) : (
                            <GateArtwork
                              label={t('artwork.alt', { title })}
                              variant={index}
                              className="mb-4"
                            />
                          )}
                          <div className="flex items-start justify-between gap-4">
                            <span className="min-w-0">
                              <span className="block text-lg font-semibold">
                                {title}
                              </span>
                              <span className="mt-1 block text-sm text-muted-foreground">
                                {language === 'ar'
                                  ? project.category_ar
                                  : project.category_en}
                              </span>
                            </span>
                            <ArrowUpRight
                              aria-hidden="true"
                              className="mt-1 size-5 shrink-0 text-accent-text transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5 rtl:group-hover:translate-y-0.5"
                            />
                          </div>
                          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                            {language === 'ar'
                              ? project.description_ar
                              : project.description_en}
                          </p>
                        </div>
                      </motion.article>
                    </Link>
                  </TiltCard>
                </Reveal>
              )
            })}
          </div>
        ) : null}
      </Container>
    </section>
  )
}
