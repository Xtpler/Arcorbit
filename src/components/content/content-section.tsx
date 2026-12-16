import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

import { GateArtwork } from '@/components/brand/gate-artwork'
import { ContentState } from '@/components/content/content-state'
import { TiltCard } from '@/components/ui/tilt-card'
import { useLanguage } from '@/hooks/use-language'
import { usePublishedContent, type ContentTable } from '@/lib/content'

interface ContentSectionProps {
  table: ContentTable
  title: string
  description?: string
  basePath?: string
  slug?: string
}

export function ContentSection({
  table,
  title,
  description,
  basePath,
  slug,
}: ContentSectionProps) {
  const { language } = useLanguage()
  const { t } = useTranslation()
  const query = usePublishedContent(table)
  const entries = query.data ?? []
  const selected = slug ? entries.find((entry) => entry.slug === slug) : null
  const empty = query.isSuccess && (slug ? selected === undefined : entries.length === 0)

  return (
    <section className="relative py-12 sm:py-16">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h1 className="display-heading font-semibold">
            {selected
              ? language === 'ar'
                ? selected.title_ar
                : selected.title_en
              : title}
          </h1>
          {description ? (
            <p className="mt-3 max-w-2xl text-base leading-relaxed text-muted-foreground">
              {selected
                ? language === 'ar'
                  ? selected.description_ar
                  : selected.description_en
                : description}
            </p>
          ) : null}
        </div>

        <ContentState
          loading={query.isPending}
          error={query.isError}
          empty={empty}
        />

        {selected ? (
          <article className="rounded-card border border-line bg-card p-6 sm:p-8">
            {selected.image_url ? (
              <img
                src={selected.image_url}
                alt={language === 'ar' ? selected.title_ar : selected.title_en}
                className="mb-6 max-h-96 w-full rounded-button object-cover"
                loading="eager"
                decoding="async"
              />
            ) : (
              <GateArtwork
                label={t('artwork.alt', {
                  title: language === 'ar' ? selected.title_ar : selected.title_en,
                })}
                className="mb-6 max-h-96"
              />
            )}
            <p className="mt-4 whitespace-pre-line text-base leading-relaxed text-muted-foreground">
              {table === 'blog_posts'
                ? (language === 'ar'
                    ? selected.content_ar
                    : selected.content_en) ||
                  (language === 'ar'
                    ? selected.description_ar
                    : selected.description_en)
                : language === 'ar'
                  ? selected.description_ar
                  : selected.description_en}
            </p>
          </article>
        ) : null}

        {!slug && query.isSuccess && entries.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {entries.map((entry, index) => {
              const entryTitle = language === 'ar' ? entry.title_ar : entry.title_en
              return (
              <TiltCard key={entry.id} className="h-full rounded-card">
                <article className="flex h-full flex-col rounded-card border border-line bg-card p-5">
                  {entry.image_url ? (
                    <img
                      src={entry.image_url}
                      alt={entryTitle}
                      className="mb-4 aspect-video w-full rounded-button object-cover"
                      loading="lazy"
                      decoding="async"
                    />
                  ) : (
                    <GateArtwork
                      label={t('artwork.alt', { title: entryTitle })}
                      variant={index}
                      className="mb-4"
                    />
                  )}
                  <h2 className="text-lg font-semibold">
                    {entryTitle}
                  </h2>
                  {table === 'testimonials' ? (
                    <p className="mt-1 text-xs font-medium text-accent-text" dir="auto">
                      {language === 'ar'
                        ? `${entry.client_name_ar ?? ''} · ${entry.role_ar ?? ''}`
                        : `${entry.client_name_en ?? ''} · ${entry.role_en ?? ''}`}
                    </p>
                  ) : null}
                  <p className="mt-3 flex-1 text-sm leading-relaxed text-muted-foreground">
                    {table === 'blog_posts'
                      ? (language === 'ar' ? entry.excerpt_ar : entry.excerpt_en) ||
                        (language === 'ar'
                          ? entry.description_ar
                          : entry.description_en)
                      : language === 'ar'
                        ? entry.description_ar
                        : entry.description_en}
                  </p>
                  {basePath ? (
                    <Link
                      to={`${basePath}/${entry.slug}`}
                      className="mt-5 text-sm font-medium text-accent-text hover:text-foreground"
                    >
                      {t('content.readMore')}
                    </Link>
                  ) : null}
                </article>
              </TiltCard>
              )
            })}
          </div>
        ) : null}
      </div>
    </section>
  )
}
