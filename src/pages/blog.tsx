import { AnimatePresence, motion, useScroll } from 'framer-motion'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  Clock3,
  Copy,
  Search,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Link, useParams } from 'react-router-dom'

import { BlogCover } from '@/components/content/blog-cover'
import { blogCoverDataUri } from '@/components/content/blog-cover-data'
import { renderMarkdown } from '@/components/content/blog-markdown'
import { ContentState } from '@/components/content/content-state'
import { Button } from '@/components/ui/button'
import { Container } from '@/components/ui/container'
import { useLanguage } from '@/hooks/use-language'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { usePublishedContent, type ContentEntry } from '@/lib/content'
import { SITE_URL } from '@/lib/site'

const PAGE_SIZE = 6
const CATEGORY_KEYS = ['all', 'planning', 'engineering', 'design'] as const
const BLOG_AUTHOR = 'Arcorbit Studio'

function getPostTitle(post: ContentEntry, language: string) {
  return language === 'ar' ? post.title_ar : post.title_en
}

function getPostExcerpt(post: ContentEntry, language: string) {
  return language === 'ar'
    ? post.excerpt_ar || post.description_ar
    : post.excerpt_en || post.description_en
}

function getPostBody(post: ContentEntry, language: string) {
  return language === 'ar'
    ? post.content_ar || post.description_ar
    : post.content_en || post.description_en
}

function formatDate(post: ContentEntry, language: string) {
  const date = post.published_at ?? post.created_at
  return new Intl.DateTimeFormat(language === 'ar' ? 'ar' : 'en', {
    dateStyle: 'medium',
  }).format(new Date(date))
}

function PostMeta({ post, language }: { post: ContentEntry; language: string }) {
  const { t } = useTranslation()

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
      <span className="inline-flex items-center gap-1.5">
        <CalendarDays aria-hidden="true" className="size-3.5" />
        <time dateTime={post.published_at ?? post.created_at}>
          {formatDate(post, language)}
        </time>
      </span>
      <span className="inline-flex items-center gap-1.5">
        <Clock3 aria-hidden="true" className="size-3.5" />
        {t('blog.readingTime', { count: post.reading_time ?? 4 })}
      </span>
    </div>
  )
}

function PostCard({
  post,
  language,
  featured = false,
}: {
  post: ContentEntry
  language: string
  featured?: boolean
}) {
  const { t } = useTranslation()
  const title = getPostTitle(post, language)
  const category = post.category ?? 'planning'

  return (
    <article
      className={`group overflow-hidden rounded-card border border-line bg-card transition-colors hover:border-line-strong ${featured ? 'grid lg:grid-cols-[1.2fr_0.8fr]' : 'flex h-full flex-col'}`}
    >
      <Link
        to={`/blog/${post.slug}`}
        aria-label={`${t('content.readMore')}: ${title}`}
        className={`block overflow-hidden ${featured ? 'min-h-64 lg:min-h-96' : ''}`}
      >
        <BlogCover
          seed={post.cover_seed ?? post.slug}
          title={title}
          className={`size-full transition-transform duration-500 group-hover:scale-[1.025] ${featured ? 'min-h-64 lg:min-h-96' : 'aspect-[16/9]'}`}
        />
      </Link>
      <div className={`flex flex-1 flex-col p-5 sm:p-6 ${featured ? 'justify-center sm:p-8 lg:p-10' : ''}`}>
        <span className="w-fit rounded-full border border-line px-3 py-1 text-xs font-medium text-accent-text">
          {t(`blog.categories.${category}`, { defaultValue: t('blog.categories.planning') })}
        </span>
        <div className="mt-4">
          <PostMeta post={post} language={language} />
        </div>
        <h2 className={`mt-4 font-semibold leading-snug ${featured ? 'text-2xl sm:text-3xl' : 'text-lg'}`}>
          <Link to={`/blog/${post.slug}`} className="rounded-button hover:text-accent-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {title}
          </Link>
        </h2>
        <p className="mt-3 flex-1 text-sm leading-relaxed text-muted-foreground">
          {getPostExcerpt(post, language)}
        </p>
        <Link
          to={`/blog/${post.slug}`}
          className="mt-5 inline-flex w-fit items-center gap-2 text-sm font-semibold text-accent-text hover:text-foreground"
        >
          {t('content.readMore')}
          {language === 'ar' ? <ArrowLeft aria-hidden="true" className="size-4" /> : <ArrowRight aria-hidden="true" className="size-4" />}
        </Link>
      </div>
    </article>
  )
}

function BlogIndex({ posts }: { posts: ContentEntry[] }) {
  const { t } = useTranslation()
  const { language } = useLanguage()
  const [category, setCategory] = useState<(typeof CATEGORY_KEYS)[number]>('all')
  const [search, setSearch] = useState('')
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)
  const featured = posts[0]
  const filtered = useMemo(() => {
    const term = search.trim().toLocaleLowerCase(language)
    return posts.slice(1).filter((post) => {
      const matchesCategory = category === 'all' || post.category === category
      const haystack = [
        getPostTitle(post, language),
        getPostExcerpt(post, language),
        getPostBody(post, language),
      ].join(' ').toLocaleLowerCase(language)
      return matchesCategory && (!term || haystack.includes(term))
    })
  }, [category, language, posts, search])

  useDocumentTitle(t('nav.blog'), t('content.blogDescription'))

  return (
    <section className="py-12 sm:py-16">
      <Container>
        <div className="max-w-3xl">
          <p className="text-sm font-semibold text-accent-text">{t('blog.eyebrow')}</p>
          <h1 className="display-heading mt-3 font-semibold">{t('nav.blog')}</h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground">
            {t('content.blogDescription')}
          </p>
        </div>

        {featured ? (
          <div className="mt-9">
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground rtl:tracking-normal">
              {t('blog.featured')}
            </p>
            <PostCard post={featured} language={language} featured />
          </div>
        ) : null}

        <div className="mt-9 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-2" role="group" aria-label={t('blog.filterLabel')}>
            {CATEGORY_KEYS.map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={category === key}
                onClick={() => {
                  setCategory(key)
                  setVisibleCount(PAGE_SIZE)
                }}
                className={`min-h-11 rounded-full border px-4 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${category === key ? 'border-gate-violet bg-gate-violet text-white' : 'border-line bg-card text-muted-foreground hover:text-foreground'}`}
              >
                {t(`blog.categories.${key}`)}
              </button>
            ))}
          </div>
          <label className="relative block w-full lg:max-w-sm">
            <span className="sr-only">{t('blog.searchLabel')}</span>
            <Search aria-hidden="true" className="absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value)
                setVisibleCount(PAGE_SIZE)
              }}
              placeholder={t('blog.searchPlaceholder')}
              className="h-11 w-full rounded-button border border-line bg-card ps-10 pe-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </label>
        </div>

        {filtered.length > 0 ? (
          <div className="mt-6 grid items-stretch gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filtered.slice(0, visibleCount).map((post) => (
              <PostCard key={post.id} post={post} language={language} />
            ))}
          </div>
        ) : (
          <p className="mt-6 rounded-card border border-line bg-card p-6 text-sm text-muted-foreground">
            {t('blog.noResults')}
          </p>
        )}
        {visibleCount < filtered.length ? (
          <div className="mt-8 text-center">
            <Button type="button" variant="secondary" onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}>
              {t('blog.loadMore')}
            </Button>
          </div>
        ) : null}
      </Container>
    </section>
  )
}

function BlogPost({ post, posts }: { post: ContentEntry; posts: ContentEntry[] }) {
  const { t } = useTranslation()
  const { language } = useLanguage()
  const articleRef = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({
    target: articleRef,
    offset: ['start start', 'end end'],
  })
  const title = getPostTitle(post, language)
  const body = getPostBody(post, language)
  const { nodes, headings } = useMemo(() => renderMarkdown(body), [body])
  const [activeHeading, setActiveHeading] = useState('')
  const [copied, setCopied] = useState(false)
  const related = posts.filter((item) => item.slug !== post.slug && item.category === post.category).slice(0, 3)
  const direction = language === 'ar' ? 'rtl' : 'ltr'

  useDocumentTitle(title, getPostExcerpt(post, language))

  useEffect(() => {
    const canonical = new URL(`/blog/${post.slug}`, SITE_URL)
    canonical.searchParams.set('lang', language)
    const image = blogCoverDataUri(post.cover_seed ?? post.slug, title)
    let imageMeta = document.head.querySelector<HTMLMetaElement>('meta[property="og:image"]')
    if (!imageMeta) {
      imageMeta = document.createElement('meta')
      imageMeta.setAttribute('property', 'og:image')
      document.head.appendChild(imageMeta)
    }
    imageMeta.content = image

    const articleSchema = {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: title,
      description: getPostExcerpt(post, language),
      author: { '@type': 'Organization', name: BLOG_AUTHOR },
      datePublished: post.published_at ?? post.created_at,
      mainEntityOfPage: canonical.toString(),
    }
    const script = document.createElement('script')
    script.type = 'application/ld+json'
    script.dataset.blogArticle = 'true'
    script.textContent = JSON.stringify(articleSchema).replace(/</g, '\\u003c')
    document.head.appendChild(script)
    return () => {
      script.remove()
      imageMeta?.remove()
    }
  }, [language, post, title])

  useEffect(() => {
    if (headings.length === 0 || !('IntersectionObserver' in window)) {
      return undefined
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        if (visible[0]?.target.id) setActiveHeading(visible[0].target.id)
      },
      { rootMargin: '-15% 0px -70% 0px' },
    )
    const elements = headings
      .map((heading) => document.getElementById(heading.id))
      .filter((element): element is HTMLElement => element !== null)
    elements.forEach((element) => observer.observe(element))
    return () => observer.disconnect()
  }, [headings])

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setCopied(true)
      toast.success(t('notifications.copied'))
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
      toast.error(t('notifications.copyFailed'))
    }
  }

  const shareUrl = encodeURIComponent(window.location.href)
  const shareTitle = encodeURIComponent(title)

  return (
    <article ref={articleRef} className="relative pb-24">
      <motion.div
        aria-hidden="true"
        className="fixed inset-x-0 top-0 z-[70] h-1 origin-left bg-gate-violet rtl:origin-right"
        style={{ scaleX: scrollYProgress }}
      />
      <Container className="py-10 sm:py-14">
        <Link to="/blog" className="inline-flex items-center gap-2 rounded-button text-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {language === 'ar' ? <ArrowRight aria-hidden="true" className="size-4" /> : <ArrowLeft aria-hidden="true" className="size-4" />}
          {t('blog.backToBlog')}
        </Link>
        <header className="mx-auto mt-8 max-w-4xl text-center">
          <span className="inline-flex rounded-full border border-line px-3 py-1 text-xs font-medium text-accent-text">
            {t(`blog.categories.${post.category ?? 'planning'}`, { defaultValue: t('blog.categories.planning') })}
          </span>
          <h1 className="mt-5 text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">
            {title}
          </h1>
          <p className="mx-auto mt-5 max-w-3xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            {getPostExcerpt(post, language)}
          </p>
          <div className="mt-6 flex justify-center">
            <PostMeta post={post} language={language} />
          </div>
        </header>

        <BlogCover
          seed={post.cover_seed ?? post.slug}
          title={title}
          className="mt-9 aspect-[16/8] w-full overflow-hidden rounded-card border border-line"
        />

        <div className="mx-auto mt-10 grid max-w-6xl gap-10 lg:grid-cols-[minmax(0,720px)_minmax(220px,1fr)]">
          <div className={`blog-prose min-w-0 text-base leading-8 text-foreground/90 ${direction === 'rtl' ? 'text-start' : ''}`} dir={direction}>
            {headings.length ? (
              <nav aria-label={t('blog.tableOfContents')} className="mb-8 rounded-card border border-line bg-card p-5">
                <h2 className="text-base font-semibold">{t('blog.tableOfContents')}</h2>
                <ol className="mt-3 space-y-2">
                  {headings.map((heading) => (
                    <li key={heading.id} className={heading.level === 3 ? 'ps-4' : ''}>
                      <a
                        href={`#${heading.id}`}
                        aria-current={activeHeading === heading.id ? 'location' : undefined}
                        className={`text-sm leading-relaxed hover:text-accent-text ${activeHeading === heading.id ? 'font-semibold text-accent-text' : 'text-muted-foreground'}`}
                      >
                        {heading.text}
                      </a>
                    </li>
                  ))}
                </ol>
              </nav>
            ) : null}
            <div className="space-y-5">{nodes}</div>
          </div>

          <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
            <section className="rounded-card border border-line bg-card p-5">
              <h2 className="font-semibold">{t('blog.share')}</h2>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <button type="button" onClick={() => void copyLink()} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-button border border-line px-3 text-xs hover:bg-background">
                  {copied ? <Check aria-hidden="true" className="size-4" /> : <Copy aria-hidden="true" className="size-4" />}
                  {copied ? t('blog.copied') : t('blog.copyLink')}
                </button>
                <ShareLink href={`https://wa.me/?text=${shareTitle}%20${shareUrl}`} label="WhatsApp" />
                <ShareLink href={`https://twitter.com/intent/tweet?text=${shareTitle}&url=${shareUrl}`} label="X" />
                <ShareLink href={`https://www.linkedin.com/sharing/share-offsite/?url=${shareUrl}`} label="LinkedIn" />
              </div>
            </section>
            <section className="rounded-card border border-line bg-card p-5">
              <h2 className="font-semibold">{t('blog.aboutAuthor')}</h2>
              <p className="mt-2 text-sm font-medium text-accent-text">{BLOG_AUTHOR}</p>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{t('blog.authorDescription')}</p>
            </section>
            {related.length ? (
              <section className="rounded-card border border-line bg-card p-5">
                <h2 className="font-semibold">{t('blog.related')}</h2>
                <ul className="mt-3 space-y-3">
                  {related.map((item) => (
                    <li key={item.id}>
                      <Link to={`/blog/${item.slug}`} className="text-sm leading-relaxed text-muted-foreground hover:text-accent-text">
                        {getPostTitle(item, language)}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </aside>
        </div>
      </Container>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-background/95 p-3 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
          <span className="hidden text-sm font-medium sm:block">{t('blog.stickyPrompt')}</span>
          <Button asChild size="sm" className="ms-auto">
            <Link to="/start">{t('nav.startProject')}<ArrowUpRight aria-hidden="true" className="size-4 rtl:-scale-x-100" /></Link>
          </Button>
        </div>
      </div>
    </article>
  )
}

function ShareLink({ href, label }: { href: string; label: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex min-h-11 items-center justify-center rounded-button border border-line px-3 text-xs hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {label}
    </a>
  )
}

function MissingBlogPost({ loading, error }: { loading: boolean; error: boolean }) {
  const { t } = useTranslation()
  useDocumentTitle(t('blog.notFoundTitle'), t('seo.descriptions.notFound'), {
    noIndex: true,
  })

  return (
    <section className="py-16">
      <Container>
        <ContentState loading={loading} error={error} empty={!loading && !error} />
        <Link to="/blog" className="mt-5 inline-flex text-sm text-accent-text">
          {t('blog.backToBlog')}
        </Link>
      </Container>
    </section>
  )
}

export function BlogPage() {
  const { slug } = useParams()
  const query = usePublishedContent('blog_posts')
  const posts = query.data ?? []
  const post = slug ? posts.find((item) => item.slug === slug) : undefined

  return (
    <AnimatePresence mode="wait" initial={false}>
      {slug ? (
        post ? (
          <motion.div
            key={post.slug}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25 }}
          >
            <BlogPost post={post} posts={posts} />
          </motion.div>
        ) : (
          <MissingBlogPost
            key="missing"
            loading={query.isPending}
            error={query.isError}
          />
        )
      ) : (
        <motion.div key="index" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <BlogIndex posts={posts} />
        </motion.div>
      )}
    </AnimatePresence>
  )
}
