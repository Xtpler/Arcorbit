import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { toTextArray } from '@/lib/i18n-values'
import { cn } from '@/lib/utils'

const ROTATION_INTERVAL_MS = 2500
const MAX_TYPED_LENGTH = 18
const EASE = [0.22, 1, 0.36, 1] as const
const RING_SIZE = '0.95em'

interface HeroHeadlineProps {
  draft: string
}

function getTypedSlotWord(value: string): string {
  const words = value.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return ''
  const [first, second] = words
  const candidate =
    second && first.length + 1 + second.length <= MAX_TYPED_LENGTH
      ? `${first} ${second}`
      : first
  return Array.from(candidate).slice(0, MAX_TYPED_LENGTH).join('').trim()
}

function RingSpacer() {
  return (
    <span
      aria-hidden="true"
      className="inline-block shrink-0"
      style={{ width: RING_SIZE, height: RING_SIZE }}
    />
  )
}

function OrbitMark({ reduceMotion }: { reduceMotion: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 48 48"
      className="inline-block shrink-0 overflow-visible text-accent-text/70"
      style={{ width: RING_SIZE, height: RING_SIZE }}
    >
      <motion.g
        animate={reduceMotion ? undefined : { rotate: 360 }}
        transition={
          reduceMotion
            ? undefined
            : { duration: 16, ease: 'linear', repeat: Infinity }
        }
        style={{ transformOrigin: '24px 24px', transformBox: 'view-box' }}
      >
        <circle
          cx="24"
          cy="24"
          r="20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        />
        <circle cx="24" cy="4" r="3.2" className="fill-cyan-deep dark:fill-cyan" />
      </motion.g>
      <circle cx="24" cy="24" r="2.6" fill="currentColor" fillOpacity="0.85" />
    </svg>
  )
}

export function HeroHeadline({ draft }: HeroHeadlineProps) {
  const { t } = useTranslation()
  const reduceMotion = Boolean(useReducedMotion())
  const [index, setIndex] = useState(0)
  const measureRef = useRef<HTMLSpanElement>(null)
  const wordsMeasureRef = useRef<HTMLSpanElement>(null)
  const [slotWidth, setSlotWidth] = useState<number | null>(null)

  const rotatingWords = useMemo(() => {
    const words = toTextArray(
      t('home.hero.rotatingWords', { returnObjects: true }),
    )
    return words.length > 0 ? words : [t('home.hero.fallbackWord')]
  }, [t])

  const typedWord = getTypedSlotWord(draft)
  const isTyping = typedWord.length > 0

  useEffect(() => {
    if (reduceMotion || isTyping) return undefined
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % rotatingWords.length)
    }, ROTATION_INTERVAL_MS)
    return () => window.clearInterval(timer)
  }, [isTyping, reduceMotion, rotatingWords.length])

  const displayWord = isTyping
    ? typedWord
    : reduceMotion
      ? rotatingWords[0]
      : rotatingWords[index % rotatingWords.length]

  useLayoutEffect(() => {
    const measure = measureRef.current
    const wordsMeasure = wordsMeasureRef.current
    if (!measure || !wordsMeasure) return undefined

    const update = () => {
      const wordWidth = measure.getBoundingClientRect().width
      const rotatingWidths = Array.from(wordsMeasure.children).map(
        (child) => child.getBoundingClientRect().width,
      )
      const maxRotatingWidth = Math.max(...rotatingWidths)
      const width = Math.min(wordWidth, maxRotatingWidth)
      if (width <= 0) return
      setSlotWidth((current) =>
        current !== null && Math.abs(current - width) < 0.5 ? current : width,
      )
    }

    update()
    if (typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver(update)
    observer.observe(measure)
    observer.observe(wordsMeasure)
    return () => observer.disconnect()
  }, [displayWord, rotatingWords])

  const before = t('home.hero.before')
  const after = t('home.hero.after')

  return (
    <h1
      data-cursor-native
      className="display-heading relative mx-auto w-full min-w-0 max-w-6xl text-center font-semibold"
    >
      <span className="sr-only">{t('home.hero.accessibleHeading')}</span>
      <span aria-hidden="true" className="grid justify-items-center">
        {rotatingWords.map((word) => (
          <span
            key={word}
            className="invisible col-start-1 row-start-1 block max-w-full text-center"
          >
            {before}{' '}
            <span className="inline-flex items-center gap-[0.14em] whitespace-nowrap align-baseline">
              <span>{word}</span>
              <RingSpacer />
            </span>{' '}
            {after}
          </span>
        ))}
        <span className="col-start-1 row-start-1 block max-w-full text-center">
          {before}{' '}
          <motion.span
            className="inline-grid max-w-full grid-cols-[minmax(0,1fr)] align-baseline [clip-path:inset(-0.35em_0_-0.35em_0)]"
            initial={false}
            animate={{ width: slotWidth ?? 'auto' }}
            transition={
              reduceMotion ? { duration: 0 } : { duration: 0.34, ease: EASE }
            }
          >
            <AnimatePresence initial={false}>
              <motion.span
                key={displayWord}
                className="inline-flex max-w-full min-w-0 items-center gap-[0.14em] whitespace-nowrap [grid-area:1/1] justify-self-start"
                initial={
                  reduceMotion ? false : { opacity: 0, y: '0.16em' }
                }
                animate={{ opacity: 1, y: 0 }}
                exit={
                  reduceMotion ? undefined : { opacity: 0, y: '-0.16em' }
                }
                transition={{ duration: reduceMotion ? 0 : 0.34, ease: EASE }}
              >
                <bdi
                  className={cn(
                    'block min-w-0',
                    isTyping && 'overflow-hidden text-ellipsis',
                  )}
                >
                  {displayWord}
                </bdi>
                <OrbitMark reduceMotion={reduceMotion} />
              </motion.span>
            </AnimatePresence>
          </motion.span>{' '}
          {after}
        </span>
        <span
          ref={measureRef}
          className="pointer-events-none invisible absolute start-0 top-0 inline-flex items-center gap-[0.14em] whitespace-nowrap"
        >
          <span>{displayWord}</span>
          <RingSpacer />
        </span>
        <span
          ref={wordsMeasureRef}
          className="pointer-events-none invisible absolute start-0 top-0 inline-flex flex-col items-start"
        >
          {rotatingWords.map((word) => (
            <span
              key={word}
              className="inline-flex items-center gap-[0.14em] whitespace-nowrap"
            >
              <span>{word}</span>
              <RingSpacer />
            </span>
          ))}
        </span>
      </span>
    </h1>
  )
}
