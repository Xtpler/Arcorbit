import { ArrowUpRight, Compass } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

import { Button } from '@/components/ui/button'
import { Container } from '@/components/ui/container'
import { useDocumentTitle } from '@/hooks/use-document-title'

export function NotFoundPage() {
  const { t } = useTranslation()
  useDocumentTitle(t('notFound.title'))

  return (
    <section className="flex min-h-[65vh] items-center py-20 sm:py-28">
      <Container className="max-w-2xl text-center">
        <div className="mx-auto flex size-16 items-center justify-center rounded-card border border-line bg-card text-accent-text">
          <Compass aria-hidden="true" className="size-7" />
        </div>
        <p className="mt-6 text-sm font-medium text-accent-text">
          {t('notFound.eyebrow')}
        </p>
        <h1 className="display-heading mt-3 font-semibold">
          {t('notFound.title')}
        </h1>
        <p className="mx-auto mt-4 max-w-lg text-base leading-relaxed text-muted-foreground">
          {t('notFound.description')}
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button asChild>
            <Link to="/">{t('notFound.primary')}</Link>
          </Button>
          <Button asChild variant="secondary">
            <Link to="/start">
              {t('notFound.secondary')}
              <ArrowUpRight
                aria-hidden="true"
                className="size-4 rtl:-scale-x-100"
              />
            </Link>
          </Button>
        </div>
      </Container>
    </section>
  )
}
