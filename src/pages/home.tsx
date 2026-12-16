import { ArrowUpRight, Globe, LayoutDashboard, Smartphone } from 'lucide-react'
import { motion, useReducedMotion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

import { ContentState } from '@/components/content/content-state'
import { IdeaGate } from '@/components/home/idea-gate'
import { ProcessStory } from '@/components/home/process-story'
import { TechnologyMarquee } from '@/components/home/technology-marquee'
import { CtaSection } from '@/components/sections/cta-section'
import { Container } from '@/components/ui/container'
import { TiltCard } from '@/components/ui/tilt-card'
import { Reveal } from '@/components/ui/reveal'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { useLanguage } from '@/hooks/use-language'
import { usePublishedContent } from '@/lib/content'

export function HomePage() {
  const { t } = useTranslation()
  const { language } = useLanguage()
  const reduceMotion = useReducedMotion()
  const services = usePublishedContent('services')
  const testimonials = usePublishedContent('testimonials')
  useDocumentTitle()

  return (
    <>
      <section className="relative overflow-hidden pb-8 pt-12 sm:pb-12 sm:pt-16">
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
                className="block text-quantum-cyan"
                initial={{ opacity: 0, y: reduceMotion ? 0 : 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: reduceMotion ? 0.18 : 0.45, delay: reduceMotion ? 0 : 0.16, ease: 'easeOut' }}
              >
                {t('home.hero.titleAccent')}
              </motion.span>
            </h1>

            <Reveal delay={0.06}>
              <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                {t('home.hero.description')}
              </p>
            </Reveal>
          </div>

          <Reveal delay={0.12} y={12}>
            <IdeaGate />
          </Reveal>
          <TechnologyMarquee />
        </Container>
      </section>

      <section className="relative py-12 sm:py-16">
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
                className="inline-flex items-center gap-1.5 rounded-button text-sm font-medium text-foreground transition-colors duration-200 hover:text-quantum-cyan"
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
          <div className="mt-3 grid gap-4 md:grid-cols-3">
            {services.data?.slice(0, 3).map((service, index) => {
              const Icon =
                service.slug === 'web-apps'
                  ? LayoutDashboard
                  : service.slug === 'mobile-apps'
                    ? Smartphone
                    : Globe
              return (
                <Reveal key={service.id} delay={index * 0.08} className="h-full">
                  <TiltCard className="h-full rounded-card">
                    <Link
                      to="/services"
                      className="group flex h-full flex-col rounded-card border border-line bg-card p-6 transition-colors duration-200 hover:border-line-strong"
                    >
                      <span className="flex size-11 items-center justify-center rounded-button border border-line bg-background text-accent-text transition-colors duration-200 group-hover:text-quantum-cyan">
                        <Icon className="size-5" />
                      </span>
                      <h3 className="mt-5 text-lg font-semibold">
                        {language === 'ar' ? service.title_ar : service.title_en}
                      </h3>
                      <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">
                        {language === 'ar'
                          ? service.description_ar
                          : service.description_en}
                      </p>
                      <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-accent-text transition-colors duration-200 group-hover:text-foreground">
                        {t('actions.learnMore')}
                        <ArrowUpRight
                          aria-hidden="true"
                          className="size-4 rtl:-scale-x-100"
                        />
                      </span>
                    </Link>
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
          <Reveal>
            <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
              {t('home.testimonialsTitle')}
            </h2>
          </Reveal>
          <div className="mt-8">
            <ContentState
              loading={testimonials.isPending}
              error={testimonials.isError}
              empty={testimonials.isSuccess && testimonials.data.length === 0}
            />
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {testimonials.data?.map((testimonial) => (
              <Reveal key={testimonial.id} className="h-full">
                <TiltCard className="h-full rounded-card">
                  <article className="h-full rounded-card border border-line bg-card p-5">
                    <h3 className="font-semibold">
                      {language === 'ar'
                        ? testimonial.title_ar
                        : testimonial.title_en}
                    </h3>
                    <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                      {language === 'ar'
                        ? testimonial.description_ar
                        : testimonial.description_en}
                    </p>
                    <p className="mt-5 text-xs font-medium text-accent-text" dir="auto">
                      {language === 'ar'
                        ? `${testimonial.client_name_ar ?? ''} · ${testimonial.role_ar ?? ''}`
                        : `${testimonial.client_name_en ?? ''} · ${testimonial.role_en ?? ''}`}
                    </p>
                  </article>
                </TiltCard>
              </Reveal>
            ))}
          </div>
        </Container>
      </section>

      <CtaSection />
    </>
  )
}
