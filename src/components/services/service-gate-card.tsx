import { ArrowUpRight, Check, ChevronDown, Clock } from 'lucide-react'
import {
  useId,
  useRef,
  type ComponentType,
  type FocusEvent,
  type PointerEvent,
} from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

import { Button } from '@/components/ui/button'
import { useLanguage } from '@/hooks/use-language'
import type { ContentEntry } from '@/lib/content'
import { cn } from '@/lib/utils'

export type ServiceIcon = ComponentType<{ className?: string }>

interface ServiceGateCardProps {
  service: ContentEntry
  icon: ServiceIcon
  isOpen: boolean
  onHoverStart: (id: string) => void
  onHoverEnd: (id: string) => void
  onFocusStart: (id: string) => void
  onFocusEnd: (id: string) => void
  onToggle: (id: string) => void
  onClose: (id: string) => void
}

/**
 * One small gate. The whole arch header is a real button; the panel it opens
 * contains the real link to the project form, so no interactive element is
 * nested inside another.
 */
export function ServiceGateCard({
  service,
  icon: Icon,
  isOpen,
  onHoverStart,
  onHoverEnd,
  onFocusStart,
  onFocusEnd,
  onToggle,
  onClose,
}: ServiceGateCardProps) {
  const { t } = useTranslation()
  const { language } = useLanguage()
  const panelId = useId()
  const headingId = useId()
  const triggerRef = useRef<HTMLButtonElement>(null)

  const id = service.slug
  const title = language === 'ar' ? service.title_ar : service.title_en
  const description =
    language === 'ar' ? service.description_ar : service.description_en
  const timeline =
    language === 'ar' ? service.timeline_ar : service.timeline_en
  const features =
    (language === 'ar' ? service.features_ar : service.features_en) ?? []
  const technologies =
    (language === 'ar' ? service.technologies_ar : service.technologies_en) ?? []

  function handlePointerEnter(event: PointerEvent<HTMLElement>): void {
    if (event.pointerType === 'mouse') {
      onHoverStart(id)
    }
  }

  function handlePointerLeave(event: PointerEvent<HTMLElement>): void {
    if (event.pointerType === 'mouse') {
      onHoverEnd(id)
    }
  }

  function handleFocus(event: FocusEvent<HTMLElement>): void {
    if (
      event.target instanceof HTMLElement &&
      event.target.matches(':focus-visible')
    ) {
      onFocusStart(id)
    }
  }

  function handleBlur(event: FocusEvent<HTMLElement>): void {
    const next = event.relatedTarget

    if (!(next instanceof Node) || !event.currentTarget.contains(next)) {
      onFocusEnd(id)
    }
  }

  return (
    <article
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      onFocusCapture={handleFocus}
      onBlurCapture={handleBlur}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && isOpen) {
          onClose(id)
          triggerRef.current?.focus()
        }
      }}
      className={cn(
        'group relative h-full overflow-hidden rounded-b-card rounded-t-[9rem] border bg-card transition-colors duration-200 sm:rounded-t-[10rem]',
        isOpen ? 'border-ring/40' : 'border-line hover:border-line-strong',
      )}
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute inset-x-5 top-4 h-28 rounded-t-full border border-line/60" />
        <div className="absolute inset-x-12 top-10 h-20 rounded-t-full border border-line/35" />
      </div>

      <button
        ref={triggerRef}
        type="button"
        onClick={() => onToggle(id)}
        aria-expanded={isOpen}
        aria-controls={panelId}
        aria-label={t(
          isOpen ? 'servicesPage.toggleClose' : 'servicesPage.toggleOpen',
          { name: title },
        )}
        className="relative z-10 flex w-full flex-col items-center px-5 pb-5 pt-10 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        <span
          className={cn(
            'flex size-14 items-center justify-center rounded-button border bg-background transition-colors duration-200',
            isOpen
              ? 'border-ring/40 text-accent'
              : 'border-line text-accent-text group-hover:text-accent',
          )}
        >
          <Icon className="size-6" />
        </span>

        <span
          id={headingId}
          className="mt-4 text-lg font-semibold tracking-tight sm:text-xl"
        >
          {title}
        </span>

        <span className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-muted-foreground">
          {t(isOpen ? 'servicesPage.collapse' : 'servicesPage.expand')}
          <ChevronDown
            aria-hidden="true"
            className={cn(
              'size-3.5 transition-transform duration-200',
              isOpen && 'rotate-180',
            )}
          />
        </span>
      </button>

      {isOpen ? (
        <div
          id={panelId}
          role="region"
          aria-labelledby={headingId}
          className="relative z-10 border-t border-line px-5 pb-6 pt-4"
        >
          <p className="text-sm leading-relaxed text-muted-foreground">
            {description}
          </p>

          <ul className="mt-4 space-y-2">
            {features.map((feature) => (
              <li
                key={feature}
                className="flex items-start gap-2 text-sm leading-relaxed text-muted-foreground"
              >
                <Check
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0 text-accent"
                />
                {feature}
              </li>
            ))}
          </ul>

          <div className="mt-4">
            <p className="text-sm font-medium text-muted-foreground">
              {t('servicesPage.technologiesLabel')}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {technologies.map((technology) => (
                <span
                  key={technology}
                  className="inline-flex items-center rounded-button border border-line bg-background px-2.5 py-1 text-sm text-muted-foreground"
                >
                  {technology}
                </span>
              ))}
            </div>
          </div>

          <div className="mt-4 rounded-button border border-line bg-background px-3 py-3">
            <div className="flex items-start gap-2">
              <Clock aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-accent" />
              <div className="min-w-0">
                <p className="text-sm font-medium text-muted-foreground">
                  {t('servicesPage.timelineLabel')}
                </p>
                <p
                  className="mt-1 text-base font-semibold text-foreground"
                  dir={language === 'ar' ? 'rtl' : 'ltr'}
                >
                  {timeline}
                </p>
                <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
                  {t('servicesPage.timelineNote')}
                </p>
              </div>
            </div>
          </div>

          <Button asChild className="mt-4 w-full">
            <Link to={`/start?service=${encodeURIComponent(id)}`}>
              {t('servicesPage.gateCta')}
              <ArrowUpRight
                aria-hidden="true"
                className="size-4 rtl:-scale-x-100"
              />
            </Link>
          </Button>
        </div>
      ) : null}
    </article>
  )
}
