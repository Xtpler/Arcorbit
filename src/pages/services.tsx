import { ArrowUpRight } from 'lucide-react'
import { useEffect, useState, type ComponentType } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router-dom'

import {
  AudienceClinicIcon,
  AudienceCreativeIcon,
  AudienceLaunchIcon,
  AudienceStoreIcon,
  ServiceAppsIcon,
  ServiceCodeIcon,
  ServiceCommerceIcon,
  ServiceDesignIcon,
  ServiceMobileIcon,
  ServiceSupportIcon,
} from '@/components/brand/brand-icons'
import { ProjectProcessTimeline } from '@/components/process/project-process-timeline'
import {
  ServiceGateCard,
  type ServiceIcon,
} from '@/components/services/service-gate-card'
import { Button } from '@/components/ui/button'
import { ContentState } from '@/components/content/content-state'
import { Container } from '@/components/ui/container'
import { TiltCard } from '@/components/ui/tilt-card'
import { Reveal } from '@/components/ui/reveal'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { usePublishedContent } from '@/lib/content'

const serviceIcons: Record<string, ServiceIcon> = {
  'web-design': ServiceDesignIcon,
  'web-development': ServiceCodeIcon,
  'web-apps': ServiceAppsIcon,
  'mobile-apps': ServiceMobileIcon,
  ecommerce: ServiceCommerceIcon,
  'ui-ux': ServiceSupportIcon,
  // legacy slugs
  websites: ServiceDesignIcon,
  maintenance: ServiceSupportIcon,
}

interface AudienceItem {
  key: string
  icon: ComponentType<{ className?: string }>
}

const audienceItems: readonly AudienceItem[] = [
  { key: 'startups', icon: AudienceLaunchIcon },
  { key: 'smallBusinesses', icon: AudienceStoreIcon },
  { key: 'clinicsRestaurants', icon: AudienceClinicIcon },
  { key: 'creatorsAgencies', icon: AudienceCreativeIcon },
]

export function ServicesPage() {
  const { t } = useTranslation()
  const location = useLocation()
  const services = usePublishedContent('services')
  useDocumentTitle(t('servicesPage.title'))

  const [pinnedId, setPinnedId] = useState<string | null>(null)
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const [focusedId, setFocusedId] = useState<string | null>(null)

  const activeId = pinnedId ?? hoveredId ?? focusedId

  useEffect(() => {
    const hash = location.hash.replace('#', '')
    if (!hash) return
    const match = services.data?.find((s) => s.slug === hash)
    if (!match) return
    setPinnedId(match.slug)
    const timer = window.setTimeout(() => {
      document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 120)
    return () => window.clearTimeout(timer)
  }, [location.hash, services.data])

  function toggleGate(id: string): void {
    setPinnedId((current) => {
      if (current === id) {
        setHoveredId(null)
        setFocusedId(null)
        return null
      }

      return id
    })
  }

  function handleHoverStart(id: string): void {
    setHoveredId(id)
  }

  function handleHoverEnd(id: string): void {
    setHoveredId((current) => (current === id ? null : current))
  }

  function handleFocusStart(id: string): void {
    setFocusedId(id)
  }

  function handleFocusEnd(id: string): void {
    setFocusedId((current) => (current === id ? null : current))
  }

  function closeGate(id: string): void {
    setPinnedId((current) => (current === id ? null : current))
    setHoveredId((current) => (current === id ? null : current))
    setFocusedId((current) => (current === id ? null : current))
  }

  return (
    <>
      <section className="relative py-12 sm:py-16">
        <Container>
          <div className="relative mx-auto max-w-3xl text-center">
            <Reveal>
              <h1 className="display-heading font-semibold">
                {t('servicesPage.title')}
              </h1>
            </Reveal>

            <Reveal delay={0.06}>
              <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                {t('servicesPage.description')}
              </p>
            </Reveal>

            <Reveal delay={0.12}>
              <p className="mt-6 text-sm text-muted-foreground">
                {t('servicesPage.hint')}
              </p>
            </Reveal>
          </div>

          <div className="mt-8">
            <ContentState
              loading={services.isPending}
              error={services.isError}
              empty={services.isSuccess && services.data.length === 0}
            />
          </div>

          <div className="mt-8 grid items-start gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {services.data?.map((service) => (
              <Reveal key={service.id}>
                <div id={service.slug} className="h-full scroll-mt-24">
                  <TiltCard className="h-full rounded-card">
                    <ServiceGateCard
                      service={service}
                      icon={serviceIcons[service.slug] ?? ServiceDesignIcon}
                      isOpen={activeId === service.slug}
                      onHoverStart={handleHoverStart}
                      onHoverEnd={handleHoverEnd}
                      onFocusStart={handleFocusStart}
                      onFocusEnd={handleFocusEnd}
                      onToggle={toggleGate}
                      onClose={closeGate}
                    />
                  </TiltCard>
                </div>
              </Reveal>
            ))}
          </div>
        </Container>
      </section>

      <ProjectProcessTimeline compact />

      <section className="relative py-12 sm:py-16">
        <Container>
          <Reveal className="max-w-2xl">
            <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
              {t('servicesPage.audience.title')}
            </h2>
          </Reveal>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {audienceItems.map((item, index) => {
              const Icon = item.icon
              const title = t(
                `servicesPage.audience.items.${item.key}.title`,
              )

              return (
                <Reveal key={item.key} delay={index * 0.06}>
                  <Link
                    to="/start"
                    aria-label={t('servicesPage.audience.buildFor', {
                      name: title,
                    })}
                    className="group flex h-full flex-col rounded-card border border-line bg-card p-5 transition-colors duration-200 hover:border-line-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <span className="flex size-10 items-center justify-center rounded-button border border-line bg-background text-accent-text transition-colors duration-200 group-hover:text-accent">
                        <Icon className="size-5" />
                      </span>
                      <ArrowUpRight
                        aria-hidden="true"
                        className="mt-1 size-4 text-muted-foreground transition-colors duration-200 group-hover:text-foreground rtl:-scale-x-100"
                      />
                    </div>

                    <h3 className="mt-4 text-base font-semibold">{title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      {t(`servicesPage.audience.items.${item.key}.description`)}
                    </p>
                  </Link>
                </Reveal>
              )
            })}
          </div>
        </Container>
      </section>

      <section className="relative py-12 sm:py-16">
        <Container>
          <Reveal>
            <div className="rounded-card border border-line bg-card px-6 py-16 text-center sm:px-12 sm:py-20">
              <h2 className="mx-auto max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl lg:text-5xl">
                {t('servicesPage.finalCta.title')}
              </h2>
              <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-muted-foreground">
                {t('servicesPage.finalCta.description')}
              </p>
              <div className="mt-8 flex justify-center">
                <Button asChild size="lg">
                  <Link to="/start">
                    {t('servicesPage.finalCta.button')}
                    <ArrowUpRight
                      aria-hidden="true"
                      className="size-4 rtl:-scale-x-100"
                    />
                  </Link>
                </Button>
              </div>
            </div>
          </Reveal>
        </Container>
      </section>
    </>
  )
}
