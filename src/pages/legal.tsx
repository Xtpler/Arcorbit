import { useTranslation } from 'react-i18next'

import { Container } from '@/components/ui/container'
import { useDocumentTitle } from '@/hooks/use-document-title'

type LegalDocument = 'privacy' | 'terms'

const sectionKeys = {
  privacy: ['information', 'use', 'sharing', 'retention', 'choices'],
  terms: ['services', 'materials', 'responsibilities', 'availability', 'contact'],
} as const

interface LegalPageProps {
  document: LegalDocument
}

export function LegalPage({ document }: LegalPageProps) {
  const { t } = useTranslation()
  const title = t(`legal.${document}.title`)
  useDocumentTitle(title, t(`seo.descriptions.${document}`))

  return (
    <section className="relative py-12 sm:py-16">
      <Container className="max-w-3xl">
        <h1 className="display-heading font-semibold">
          {title}
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
          {t(`legal.${document}.intro`)}
        </p>
        <div className="mt-8 space-y-6">
          {sectionKeys[document].map((key) => (
            <section
              key={key}
              className="rounded-card border border-line bg-card p-5 sm:p-6"
            >
              <h2 className="text-lg font-semibold">
                {t(`legal.${document}.sections.${key}.title`)}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                {t(`legal.${document}.sections.${key}.body`)}
              </p>
            </section>
          ))}
        </div>
      </Container>
    </section>
  )
}
