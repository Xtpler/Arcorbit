import { ArrowUpRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

import { ProjectProcessTimeline } from '@/components/process/project-process-timeline'
import { Button } from '@/components/ui/button'
import { Container } from '@/components/ui/container'
import { Reveal } from '@/components/ui/reveal'
import { useDocumentTitle } from '@/hooks/use-document-title'

const valueKeys = ['clarity', 'craft', 'partnership'] as const
const technologies = ['React', 'TypeScript', 'Supabase', 'PostgreSQL', 'Figma']

export function AboutPage() {
  const { t } = useTranslation()
  useDocumentTitle(t('about.title'))

  return (
    <>
      <section className="relative pb-4 pt-6 sm:pt-8">
        <Container>
          <Reveal>
            <header className="max-w-3xl">
              <h1 className="text-balance text-3xl font-semibold leading-tight tracking-tight text-foreground sm:text-4xl lg:text-[2.75rem] rtl:tracking-normal">
                {t('about.title')}
              </h1>
              <p className="mt-4 max-w-2xl text-base leading-8 text-muted-foreground sm:mt-5 sm:text-lg">
                {t('about.intro')}
              </p>
            </header>
          </Reveal>

          <div className="mt-7 grid gap-5 sm:mt-8 lg:grid-cols-2 lg:items-stretch">
            <Reveal className="h-full">
              <article className="h-full rounded-card border border-line border-s-2 border-s-accent-text/60 bg-card p-6 sm:p-8">
                <h2 className="text-sm font-semibold text-accent-text">
                  {t('about.storyTitle')}
                </h2>
                <p
                  dir="auto"
                  className="mt-3 max-w-[34rem] text-base leading-8 text-foreground/85 sm:text-lg sm:leading-9"
                >
                  {t('about.story')}
                </p>
              </article>
            </Reveal>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
              <Reveal delay={0.06} className="h-full">
                <article className="h-full rounded-card border border-line bg-card p-6">
                  <h2 className="text-lg font-semibold sm:text-xl">{t('about.missionTitle')}</h2>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    {t('about.mission')}
                  </p>
                </article>
              </Reveal>
              <Reveal delay={0.1} className="h-full">
                <article className="h-full rounded-card border border-line bg-card p-6">
                  <h2 className="text-lg font-semibold sm:text-xl">{t('about.founderTitle')}</h2>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    {t('about.founder')}
                  </p>
                  <p className="mt-4 text-sm font-medium text-accent-text">Hussian Ahmed</p>
                </article>
              </Reveal>
            </div>
          </div>

          <div className="mt-10 sm:mt-12">
            <Reveal>
              <h2 className="text-2xl font-semibold tracking-tight rtl:tracking-normal sm:text-3xl">
                {t('about.valuesTitle')}
              </h2>
            </Reveal>
            <div className="mt-5 grid gap-4 md:grid-cols-3">
              {valueKeys.map((key, index) => (
                <Reveal key={key} delay={index * 0.04} className="h-full">
                  <article className="h-full rounded-card border border-line bg-card p-5">
                    <h3 className="font-semibold">{t(`about.values.${key}.title`)}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      {t(`about.values.${key}.description`)}
                    </p>
                  </article>
                </Reveal>
              ))}
            </div>
          </div>
        </Container>
      </section>

      <ProjectProcessTimeline compact />

      <section className="relative pb-14 pt-2 sm:pb-20">
        <Container>
          <Reveal>
            <div className="rounded-card border border-line bg-card p-6 sm:p-8">
              <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start lg:gap-10">
                <div>
                  <h2 className="text-xl font-semibold tracking-tight rtl:tracking-normal sm:text-2xl">
                    {t('about.stackTitle')}
                  </h2>
                  <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">
                    {t('about.stackDescription')}
                  </p>
                </div>
                <ul className="flex flex-wrap gap-2 lg:max-w-sm lg:justify-end">
                  {technologies.map((technology) => (
                    <li
                      key={technology}
                      className="rounded-button border border-line px-3 py-1.5 text-xs font-medium"
                    >
                      {technology}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </Reveal>

          <Reveal delay={0.05}>
            <div className="mt-6 rounded-card border border-line bg-card p-6 sm:flex sm:items-center sm:justify-between sm:gap-8 sm:p-8">
              <h2 className="max-w-2xl text-balance text-xl font-semibold leading-relaxed sm:text-2xl">
                {t('about.cta')}
              </h2>
              <div className="mt-5 shrink-0 sm:mt-0">
                <Button asChild size="lg">
                  <Link to="/start">
                    {t('nav.startProject')}
                    <ArrowUpRight aria-hidden="true" className="size-4 rtl:-scale-x-100" />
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
