import { ArrowRight, ArrowUpRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

import { Button } from '@/components/ui/button'
import { MagneticButton } from '@/components/ui/magnetic-button'
import { Container } from '@/components/ui/container'
import { Reveal } from '@/components/ui/reveal'

export function CtaSection() {
  const { t } = useTranslation()

  return (
    <section className="relative py-12 sm:py-16">
      <Container>
        <Reveal>
          <div className="rounded-card border border-line bg-card px-6 py-16 text-center sm:px-12 sm:py-20">
            <h2 className="mx-auto max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl lg:text-5xl">
              {t('home.cta.title')}
            </h2>
            <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground">
              {t('home.cta.description')}
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <MagneticButton asChild size="lg">
                <Link to="/start">
                  {t('home.cta.button')}
                  <ArrowUpRight
                    aria-hidden="true"
                    className="size-4 rtl:-scale-x-100"
                  />
                </Link>
              </MagneticButton>
              <Button asChild variant="secondary" size="lg">
                <Link to="/process">
                  {t('home.cta.secondary')}
                  <ArrowRight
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
  )
}
