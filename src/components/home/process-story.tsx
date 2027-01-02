import { ArrowUpRight } from 'lucide-react'
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

import { ProcessStepGlyph } from '@/components/brand/brand-icons'
import { Container } from '@/components/ui/container'
import { MagneticButton } from '@/components/ui/magnetic-button'
import { Reveal } from '@/components/ui/reveal'

const steps = ['discover', 'plan', 'design', 'build', 'launch'] as const

export function ProcessStory() {
  const { t } = useTranslation()
  const reduceMotion = useReducedMotion()
  const ref = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start 80%', 'end 45%'],
  })
  const fill = useTransform(scrollYProgress, [0, 1], [0, 1])

  return (
    <section ref={ref} className="relative py-12 sm:py-16">
      <Container>
        <Reveal>
          <div className="max-w-3xl">
            <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
              {t('home.process.title')}
            </h2>
            <p className="mt-3 text-base leading-relaxed text-muted-foreground">
              {t('home.process.description')}
            </p>
          </div>
        </Reveal>

        <div className="relative mt-10">
          {/* Desktop horizontal line */}
          <div aria-hidden="true" className="absolute start-0 end-0 top-5 hidden h-px bg-line md:block">
            {reduceMotion ? (
              <div className="h-full w-full bg-primary/70" />
            ) : (
              <motion.div className="h-full origin-left bg-primary rtl:origin-right" style={{ scaleX: fill }} />
            )}
          </div>

          {/* Mobile vertical line */}
          <div aria-hidden="true" className="absolute bottom-0 start-5 top-0 w-px bg-line md:hidden">
            {reduceMotion ? (
              <div className="h-full w-full bg-primary/70" />
            ) : (
              <motion.div className="w-full origin-top bg-primary" style={{ scaleY: fill }} />
            )}
          </div>

          <ol className="grid gap-8 md:grid-cols-5 md:gap-4">
            {steps.map((step, index) => (
              <li key={step} className="relative ps-14 md:ps-0 md:pt-12">
                <span
                  aria-hidden="true"
                  className="absolute start-0 top-0 flex size-10 items-center justify-center rounded-full border border-primary/50 bg-background text-accent-text md:start-0 md:top-0"
                >
                  <ProcessStepGlyph step={step} className="size-5" />
                  <span className="sr-only">{String(index + 1).padStart(2, '0')}</span>
                </span>
                <h3 className="text-base font-semibold">
                  {t(`home.process.steps.${step}.title`)}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {t(`home.process.steps.${step}.description`)}
                </p>
              </li>
            ))}
          </ol>
        </div>

        <Reveal delay={0.1}>
          <div className="mt-10 flex flex-wrap items-center gap-4 border-t border-line pt-6">
            <p className="text-sm font-medium text-accent-text">
              {t('home.process.priceNote')}
            </p>
            <MagneticButton asChild size="md" className="sm:ms-auto">
              <Link to="/start">
                {t('nav.startProject')}
                <ArrowUpRight aria-hidden="true" className="size-4 rtl:-scale-x-100" />
              </Link>
            </MagneticButton>
          </div>
        </Reveal>
      </Container>
    </section>
  )
}
