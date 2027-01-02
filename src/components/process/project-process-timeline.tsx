import { motion, useReducedMotion } from 'framer-motion'
import { useTranslation } from 'react-i18next'

import { ProcessStepGlyph } from '@/components/brand/brand-icons'
import { Container } from '@/components/ui/container'

const processSteps = ['review', 'call', 'proposal', 'kickoff'] as const

interface ProjectProcessTimelineProps {
  compact?: boolean
  headingLevel?: 'h1' | 'h2'
}

export function ProjectProcessTimeline({
  compact = false,
  headingLevel = 'h2',
}: ProjectProcessTimelineProps) {
  const { t } = useTranslation()
  const reduceMotion = useReducedMotion()
  const Heading = headingLevel

  return (
    <section className={`relative ${compact ? 'py-10 sm:py-12' : 'py-14 sm:py-20'}`}>
      <Container>
        <div className="max-w-3xl">
          <p className="text-sm font-medium text-accent-text">
            {t('projectProcess.eyebrow')}
          </p>
          <Heading
            className={
              headingLevel === 'h1'
                ? 'display-heading mt-3 font-semibold'
                : 'mt-3 text-3xl font-semibold tracking-tight sm:text-4xl'
            }
          >
            {t('projectProcess.title')}
          </Heading>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground">
            {t('projectProcess.description')}
          </p>
        </div>

        <motion.ol
          className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-4"
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.2 }}
          variants={{
            hidden: {},
            visible: { transition: { staggerChildren: reduceMotion ? 0 : 0.1 } },
          }}
        >
          {processSteps.map((step, index) => (
            <motion.li
              key={step}
              variants={{
                hidden: reduceMotion ? { opacity: 1 } : { opacity: 0, y: 18 },
                visible: { opacity: 1, y: 0 },
              }}
              transition={{ duration: reduceMotion ? 0 : 0.4 }}
              className="rounded-card border border-line bg-card p-5"
            >
              <span
                aria-hidden="true"
                className="inline-flex size-10 items-center justify-center rounded-full border border-line bg-background text-accent-text"
              >
                <ProcessStepGlyph step={step} className="size-5" />
                <span className="sr-only">{String(index + 1).padStart(2, '0')}</span>
              </span>
              <h3 className="mt-5 text-lg font-semibold">
                {t(`projectProcess.steps.${step}.title`)}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {t(`projectProcess.steps.${step}.description`)}
              </p>
            </motion.li>
          ))}
        </motion.ol>

        <p className="mt-6 text-sm font-medium text-accent-text">
          {t('projectProcess.priceNote')}
        </p>
      </Container>
    </section>
  )
}
