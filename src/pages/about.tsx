import { useTranslation } from 'react-i18next'

import { Container } from '@/components/ui/container'
import { ProjectProcessTimeline } from '@/components/process/project-process-timeline'
import { Reveal } from '@/components/ui/reveal'
import { useDocumentTitle } from '@/hooks/use-document-title'

const valueKeys = ['clarity', 'craft', 'partnership'] as const

export function AboutPage() {
  const { t } = useTranslation()
  useDocumentTitle(t('about.title'))

  return (
    <>
    <section className="relative py-12 sm:py-16">
      <Container>
        <Reveal>
          <div className="mx-auto max-w-3xl">
            <h1 className="display-heading font-semibold">
              {t('about.title')}
            </h1>
            <p className="mt-5 text-lg leading-relaxed text-muted-foreground">
              {t('about.story')}
            </p>
          </div>
        </Reveal>

        <div className="mt-8 grid gap-4 md:grid-cols-2">
          <Reveal>
            <article className="h-full rounded-card border border-line bg-card p-6">
              <h2 className="text-xl font-semibold">{t('about.missionTitle')}</h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                {t('about.mission')}
              </p>
            </article>
          </Reveal>
          <Reveal delay={0.05}>
            <article className="h-full rounded-card border border-line bg-card p-6">
              <h2 className="text-xl font-semibold">{t('about.founderTitle')}</h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                {t('about.founder')}
              </p>
              <p className="mt-4 text-sm font-medium text-accent-text">
                Hussian Ahmed
              </p>
            </article>
          </Reveal>
        </div>

        <Reveal>
          <div className="mt-10">
            <h2 className="text-2xl font-semibold">{t('about.valuesTitle')}</h2>
            <div className="mt-5 grid gap-4 md:grid-cols-3">
              {valueKeys.map((key) => (
                <article
                  key={key}
                  className="rounded-card border border-line bg-card p-5"
                >
                  <h3 className="font-semibold">{t(`about.values.${key}.title`)}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {t(`about.values.${key}.description`)}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </Reveal>

        <Reveal>
          <div className="mt-10 rounded-card border border-line bg-card p-6">
            <h2 className="text-2xl font-semibold">{t('about.stackTitle')}</h2>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">
              {t('about.stackDescription')}
            </p>
            <ul className="mt-5 flex flex-wrap gap-2">
              {['React', 'TypeScript', 'Supabase', 'PostgreSQL', 'Figma'].map(
                (technology) => (
                  <li
                    key={technology}
                    className="rounded-button border border-line px-3 py-1.5 text-xs font-medium"
                  >
                    {technology}
                  </li>
                ),
              )}
            </ul>
          </div>
        </Reveal>
      </Container>
    </section>
    <ProjectProcessTimeline compact />
    </>
  )
}
