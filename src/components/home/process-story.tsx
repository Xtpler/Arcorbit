import {
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from 'framer-motion'
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'

import { Logo } from '@/components/brand/logo'
import { Container } from '@/components/ui/container'
import { Reveal } from '@/components/ui/reveal'
import { AnimatedCounter } from '@/components/ui/animated-counter'

const stepKeys = ['discover', 'plan', 'design', 'build', 'launch', 'support'] as const

interface ProcessStepProps {
  index: number
  progress: MotionValue<number>
  title: string
  description: string
  reduceMotion: boolean | null
}

function ProcessStep({
  index,
  progress,
  title,
  description,
  reduceMotion,
}: ProcessStepProps) {
  const start = index / stepKeys.length
  const focus = (index + 0.6) / stepKeys.length
  const end = (index + 1.2) / stepKeys.length
  const opacity = useTransform(
    progress,
    [start, focus, Math.min(1, end)],
    [0.55, 1, 1],
  )

  return (
    <motion.li
      style={{ opacity }}
      initial={reduceMotion ? false : { y: 32 }}
      whileInView={{ y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{
        duration: reduceMotion ? 0.2 : 0.55,
        delay: reduceMotion ? 0 : index * 0.08,
        ease: [0.22, 1, 0.36, 1],
      }}
      className="flex items-start gap-4 rounded-button border border-line bg-background/80 p-4"
    >
      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full border border-line-strong text-xs font-semibold tabular-nums text-quantum-cyan">
        {String(index + 1).padStart(2, '0')}
      </span>
      <div>
        <h3 className="font-semibold">{title}</h3>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          {description}
        </p>
      </div>
    </motion.li>
  )
}

export function ProcessStory() {
  const { t } = useTranslation()
  const reduceMotion = useReducedMotion()
  const rootRef = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({
    target: rootRef,
    offset: ['start 75%', 'end 35%'],
  })
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 100,
    damping: 24,
    mass: 0.2,
  })
  const fillScale = useTransform(
    reduceMotion ? scrollYProgress : smoothProgress,
    [0, 1],
    [0, 1],
  )

  return (
    <section ref={rootRef} className="relative py-12 sm:py-16">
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

        <div className="mt-7 grid grid-cols-3 gap-3 sm:max-w-xl">
          <AnimatedCounter value={6} label={t('home.process.metrics.steps')} />
          <AnimatedCounter value={3} label={t('home.process.metrics.disciplines')} />
          <AnimatedCounter value={2} label={t('home.process.metrics.languages')} />
        </div>

        <div className="mt-8 grid min-h-[34rem] items-center gap-8 rounded-card border border-line bg-card/70 p-5 sm:p-8 lg:grid-cols-[0.75fr_1.25fr]">
          <div className="relative mx-auto flex aspect-square w-44 items-center justify-center sm:w-56">
            <div className="absolute inset-[18%] overflow-hidden rounded-t-full border border-line-strong">
              <motion.div
                className="absolute inset-x-0 bottom-0 h-full origin-bottom bg-gradient-to-t from-gate-violet/50 via-quantum-cyan/20 to-transparent"
                style={{ scaleY: fillScale }}
              />
            </div>
            <svg
              aria-hidden="true"
              viewBox="0 0 200 200"
              fill="none"
              className="absolute inset-0 size-full"
            >
              <ellipse
                cx="100"
                cy="100"
                rx="91"
                ry="31"
                transform="rotate(34 100 100)"
                stroke="var(--color-gate-violet)"
                strokeWidth="1.2"
                opacity=".6"
              />
              <ellipse
                cx="100"
                cy="100"
                rx="91"
                ry="31"
                transform="rotate(-34 100 100)"
                stroke="var(--color-quantum-cyan)"
                strokeWidth="1.2"
                opacity=".5"
              />
            </svg>
            <Logo className="relative size-14" />
          </div>

          <ol className="space-y-3">
            {stepKeys.map((key, index) => (
              <ProcessStep
                key={key}
                index={index}
                progress={smoothProgress}
                title={t(`home.process.steps.${key}.title`)}
                description={t(`home.process.steps.${key}.description`)}
                reduceMotion={reduceMotion}
              />
            ))}
          </ol>
        </div>
      </Container>
    </section>
  )
}
