import {
  ArrowDown,
  ArrowUpRight,
  BadgeCheck,
  Code2,
  Gauge,
  Headphones,
  LayoutDashboard,
  LifeBuoy,
  MessageSquare,
  MonitorSmartphone,
  PenTool,
  ShoppingBag,
  Smartphone,
} from 'lucide-react'
import { motion, useReducedMotion } from 'framer-motion'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

import { GateArtwork } from '@/components/brand/gate-artwork'
import { ContentState } from '@/components/content/content-state'
import { IdeaGate } from '@/components/home/idea-gate'
import { ProcessStory } from '@/components/home/process-story'
import { TechnologyMarquee } from '@/components/home/technology-marquee'
import { CtaSection } from '@/components/sections/cta-section'
import { Button } from '@/components/ui/button'
import { Container } from '@/components/ui/container'
import { MagneticButton } from '@/components/ui/magnetic-button'
import { Reveal } from '@/components/ui/reveal'
import { TiltCard } from '@/components/ui/tilt-card'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { useLanguage } from '@/hooks/use-language'
import { usePublishedContent } from '@/lib/content'

export function HomePage() {
  const { t } = useTranslation()
  const { language } = useLanguage()
  const reduceMotion = useReducedMotion()
  const services = usePublishedContent('services')
  const portfolio = usePublishedContent('portfolio_items')
  useDocumentTitle(t('nav.home'))
  const hasDemoWork = (portfolio.data ?? []).some((item) => !item.is_real_client_work)

  useEffect(() => {
    const faq = t('home.faq', { returnObjects: true }) as Array<{ q: string; a: string }>
    const script = document.createElement('script')
    script.type = 'application/ld+json'
    script.dataset.homeFaq = 'true'
    script.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faq.map((item) => ({
        '@type': 'Question',
        name: item.q,
        acceptedAnswer: { '@type': 'Answer', text: item.a },
      })),
    }).replace(/</g, '\\u003c')
    document.head.appendChild(script)
    return () => { script.remove() }
  }, [t, language])

  return (
    <>
      <section className="relative overflow-hidden pb-6 pt-6 sm:pb-10 sm:pt-10 lg:pb-12">
        <Container className="relative z-10">
          <div className="mx-auto max-w-3xl text-center">
            <h1 className="display-heading font-semibold">
              <motion.span
                className="block"
                initial={{ opacity: 0, y: reduceMotion ? 0 : 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: reduceMotion ? 0.18 : 0.45, ease: 'easeOut' }}
              >
                {t('home.hero.titleLead')}
              </motion.span>
              <motion.span
                className="block"
                initial={{ opacity: 0, y: reduceMotion ? 0 : 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: reduceMotion ? 0.18 : 0.45, delay: reduceMotion ? 0 : 0.08, ease: 'easeOut' }}
              >
                {t('home.hero.titleHighlight')}
              </motion.span>
              <motion.span
                className="block text-cyan"
                initial={{ opacity: 0, y: reduceMotion ? 0 : 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: reduceMotion ? 0.18 : 0.45, delay: reduceMotion ? 0 : 0.16, ease: 'easeOut' }}
              >
                {t('home.hero.titleAccent')}
              </motion.span>
            </h1>

            <Reveal delay={0.06}>
              <p className="mx-auto mt-4 max-w-2xl text-base font-medium leading-relaxed text-foreground/85 sm:text-lg">
                {t('home.hero.supporting')}
              </p>
              <p className="mx-auto mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                {t('home.hero.subline')}
              </p>
            </Reveal>

            <Reveal delay={0.1} y={10}>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                <Button
                  type="button"
                  variant="secondary"
                  size="lg"
                  className="min-h-11"
                  onClick={() => {
                    document.getElementById('services')?.scrollIntoView({
                      behavior: reduceMotion ? 'auto' : 'smooth',
                      block: 'start',
                    })
                  }}
                >
                  {t('home.hero.ctaServices')}
                  <ArrowDown aria-hidden="true" className="size-4" />
                </Button>
                <MagneticButton asChild size="lg" className="min-h-11">
                  <Link to="/start">
                    {t('home.hero.ctaStart')}
                    <ArrowUpRight aria-hidden="true" className="size-4 rtl:-scale-x-100" />
                  </Link>
                </MagneticButton>
              </div>
            </Reveal>
          </div>

          <Reveal delay={0.14} y={12}>
            <IdeaGate />
          </Reveal>
          <TechnologyMarquee />
        </Container>
      </section>

      <section id="services" className="relative scroll-mt-24 py-12 sm:py-16">
        <Container>
          <div className="flex flex-wrap items-end justify-between gap-6">
            <Reveal className="max-w-2xl">
              <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
                {t('home.services.title')}
              </h2>
              <p className="mt-3 text-base leading-relaxed text-muted-foreground">
                {t('home.services.description')}
              </p>
            </Reveal>

            <Reveal delay={0.1}>
              <Link
                to="/services"
                aria-label={`${t('actions.learnMore')} ? ${t('home.services.title')}`}
                className="inline-flex items-center gap-1.5 rounded-button text-sm font-medium text-foreground transition-colors duration-200 hover:text-cyan"
              >
                {t('actions.learnMore')}
                <ArrowUpRight
                  aria-hidden="true"
                  className="size-4 rtl:-scale-x-100"
                />
              </Link>
            </Reveal>
          </div>

          <div className="mt-8">
            <ContentState
              loading={services.isPending}
              error={services.isError}
              empty={services.isSuccess && services.data.length === 0}
            />
          </div>
          <div className="mt-3 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {services.data?.slice(0, 6).map((service, index) => {
              const icons: Record<string, typeof PenTool> = {
                'web-design': PenTool,
                'web-development': Code2,
                'web-apps': LayoutDashboard,
                'mobile-apps': Smartphone,
                ecommerce: ShoppingBag,
                'ui-ux': LifeBuoy,
                websites: PenTool,
                maintenance: LifeBuoy,
              }
              const Icon = icons[service.slug] ?? PenTool
              const title = language === 'ar' ? service.title_ar : service.title_en
              const description = language === 'ar' ? service.description_ar : service.description_en
              return (
                <Reveal key={service.id} delay={index * 0.06} className="h-full">
                  <TiltCard className="h-full rounded-card">
                    <article className="group relative flex h-full flex-col overflow-hidden rounded-b-card rounded-t-[7rem] border border-line bg-card p-6 pt-10 transition-colors duration-200 hover:border-glow/35">
                      <div aria-hidden="true" className="pointer-events-none absolute inset-x-5 top-4 h-24 rounded-t-full border border-line/60 transition-colors duration-200 group-hover:border-gate-violet/35" />
                      <div aria-hidden="true" className="pointer-events-none absolute inset-x-10 top-9 h-16 rounded-t-full border border-line/35" />
                      <span className="relative z-10 mx-auto flex size-12 items-center justify-center rounded-button border border-line bg-background text-accent-text transition-colors duration-200 group-hover:text-cyan">
                        <Icon className="size-5" />
                      </span>
                      <h3 className="relative z-10 mt-5 text-center text-lg font-semibold">{title}</h3>
                      <p className="relative z-10 mt-2 flex-1 text-center text-sm leading-relaxed text-muted-foreground">
                        {description}
                      </p>
                      <div className="relative z-10 mt-5 flex items-center justify-center gap-4 text-sm font-medium">
                        <Link
                          to={`/services#${service.slug}`}
                          aria-label={`${t('actions.learnMore')} ? ${title}`}
                          className="inline-flex items-center gap-1.5 text-muted-foreground transition-colors duration-200 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                        >
                          {t('actions.learnMore')}
                          <ArrowUpRight aria-hidden="true" className="size-4 rtl:-scale-x-100" />
                        </Link>
                        <Link
                          to={`/start?service=${encodeURIComponent(service.slug)}`}
                          className="inline-flex items-center gap-1.5 text-accent-text transition-colors duration-200 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                        >
                          {t('servicesPage.gateCta')}
                          <ArrowUpRight aria-hidden="true" className="size-4 rtl:-scale-x-100" />
                        </Link>
                      </div>
                    </article>
                  </TiltCard>
                </Reveal>
              )
            })}
          </div>
        </Container>
      </section>

      <ProcessStory />

      <section className="relative py-12 sm:py-16">
        <Container>
          <div className="flex flex-wrap items-end justify-between gap-6">
            <Reveal className="max-w-2xl">
              <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">{t('home.workTitle')}</h2>
              <p className="mt-3 text-base leading-relaxed text-muted-foreground">{t('home.workDescription')}</p>
            </Reveal>
            <Reveal delay={0.08}>
              <Link to="/portfolio" aria-label={`${t('actions.learnMore')} ? ${t('home.workTitle')}`} className="inline-flex items-center gap-1.5 rounded-button text-sm font-medium text-foreground transition-colors duration-200 hover:text-cyan">
                {t('actions.learnMore')}
                <ArrowUpRight aria-hidden="true" className="size-4 rtl:-scale-x-100" />
              </Link>
            </Reveal>
          </div>
          <div className="mt-8">
            <ContentState loading={portfolio.isPending} error={portfolio.isError} empty={false} />
            {portfolio.isSuccess && portfolio.data.length === 0 ? (
              <div className="rounded-card border border-line bg-card p-8 text-center sm:p-12">
                <h3 className="text-2xl font-semibold tracking-tight">{t('content.emptyPortfolioTitle')}</h3>
                <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">{t('content.emptyPortfolioDescription')}</p>
                <Button asChild size="lg" className="mt-6">
                  <Link to="/start">{t('nav.startProject')}</Link>
                </Button>
              </div>
            ) : null}
          </div>
          <div className="grid gap-5 md:grid-cols-2">
            {portfolio.data?.slice(0, 4).map((project, index) => {
              const title = language === 'ar' ? project.title_ar : project.title_en
              return (
                <Reveal key={project.id} delay={index * 0.04} className="h-full">
                  <TiltCard className="h-full rounded-card">
                    <Link to={`/portfolio/${project.slug}`} className="block h-full rounded-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                      <article className="group h-full overflow-hidden rounded-card border border-line bg-card transition-colors hover:border-line-strong">
                        <div className="p-4 sm:p-5">
                          {project.image_url ? (
                            <img src={project.image_url} alt={title} loading="lazy" decoding="async" className="mb-4 aspect-video w-full rounded-button object-cover" />
                          ) : (
                            <GateArtwork label={t('artwork.alt', { title })} variant={index} className="mb-4" />
                          )}
                          {!project.is_real_client_work ? (
                            <span className="mb-3 inline-flex rounded-button border border-line bg-background px-2.5 py-1 text-sm font-medium text-photon/75">
                              {t('content.demoConcept')}
                            </span>
                          ) : null}
                          <div className="flex items-start justify-between gap-4">
                            <span className="min-w-0">
                              <span className="block text-lg font-semibold">{title}</span>
                              <span className="mt-1 block text-sm text-muted-foreground">{language === 'ar' ? project.category_ar : project.category_en}</span>
                            </span>
                            <ArrowUpRight aria-hidden="true" className="mt-1 size-5 shrink-0 text-accent-text transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5" />
                          </div>
                          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">{language === 'ar' ? project.description_ar : project.description_en}</p>
                          <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-accent-text">
                            {t('content.viewProject')}
                            <ArrowUpRight aria-hidden="true" className="size-4 rtl:-scale-x-100" />
                          </span>
                        </div>
                      </article>
                    </Link>
                  </TiltCard>
                </Reveal>
              )
            })}
          </div>
          {hasDemoWork ? <p className="mt-5 text-sm text-muted-foreground">{t('content.demoNote')}</p> : null}
        </Container>
      </section>

      <section className="relative py-12 sm:py-16">
        <Container>
          <Reveal className="max-w-2xl">
            <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">{t('home.whyTitle')}</h2>
            <p className="mt-3 text-base leading-relaxed text-muted-foreground">{t('home.whyDescription')}</p>
          </Reveal>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {([
              { icon: BadgeCheck, key: 0 },
              { icon: Code2, key: 1 },
              { icon: MonitorSmartphone, key: 2 },
              { icon: Gauge, key: 3 },
              { icon: MessageSquare, key: 4 },
              { icon: Headphones, key: 5 },
            ] as const).map(({ icon: Icon, key }, index) => {
              const item = (t('home.whyItems', { returnObjects: true }) as Array<{ title: string; description: string }>)[key]
              return (
                <Reveal key={key} delay={index * 0.04} className="h-full">
                  <div className="h-full rounded-card border border-line bg-card p-6">
                    <span className="flex size-11 items-center justify-center rounded-button border border-line bg-background text-accent-text">
                      <Icon className="size-5" />
                    </span>
                    <h3 className="mt-4 text-base font-semibold">{item?.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item?.description}</p>
                  </div>
                </Reveal>
              )
            })}
          </div>
        </Container>
      </section>

      <section className="relative py-12 sm:py-16">
        <Container>
          <Reveal className="max-w-2xl">
            <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">{t('home.faqTitle')}</h2>
            <p className="mt-3 text-base leading-relaxed text-muted-foreground">{t('home.faqDescription')}</p>
          </Reveal>
          <div className="mt-8 space-y-3">
            {(t('home.faq', { returnObjects: true }) as Array<{ q: string; a: string }>).map((item, index) => (
              <Reveal key={index} delay={index * 0.03}>
                <details className="group rounded-card border border-line bg-card p-5">
                  <summary className="cursor-pointer list-none pr-8 text-base font-semibold marker:content-none [&::-webkit-details-marker]:hidden">
                    <span className="flex items-center justify-between gap-4">
                      <span>{item.q}</span>
                      <span aria-hidden="true" className="text-muted-foreground transition-transform duration-200 group-open:rotate-45">+</span>
                    </span>
                  </summary>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{item.a}</p>
                </details>
              </Reveal>
            ))}
          </div>
        </Container>
      </section>

      <CtaSection />
    </>
  )
}
