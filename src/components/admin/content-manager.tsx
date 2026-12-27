import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ExternalLink, ImagePlus, Plus, Search, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import {
  AdminBadge,
  AdminConfirmDialog,
  AdminField,
  AdminQueryState,
  AdminToggle,
  adminInputClass,
  adminTextareaClass,
} from '@/components/admin/admin-ui'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/use-auth'
import {
  deleteAdminContent,
  fetchAdminContent,
  saveAdminContent,
  type AdminContentEntry,
  type AdminContentTable,
  type AdminContentValues,
} from '@/lib/supabase/admin'
import { supabase } from '@/lib/supabase/client'

const EMPTY_VALUES: AdminContentValues = {
  id: '',
  title_ar: '',
  title_en: '',
  description_ar: '',
  description_en: '',
  slug: '',
  is_published: false,
  sort_order: 0,
  features_ar: '',
  features_en: '',
  technologies_ar: '',
  technologies_en: '',
  timeline_ar: '',
  timeline_en: '',
  image_url: '',
  project_url: '',
  category_ar: '',
  category_en: '',
  is_real_client_work: false,
  is_verified_real: false,
  client_name_ar: '',
  client_name_en: '',
  role_ar: '',
  role_en: '',
  excerpt_ar: '',
  excerpt_en: '',
  content_ar: '',
  content_en: '',
  published_at: null,
  category: 'planning',
  reading_time: '5',
  cover_seed: '',
  author: 'Arcorbit Studio',
}

const IMAGE_LIMIT = 10 * 1024 * 1024

function getEntryValues(entry: AdminContentEntry | null): AdminContentValues {
  if (!entry) return { ...EMPTY_VALUES }
  return {
    id: entry.id,
    title_ar: entry.title_ar ?? '',
    title_en: entry.title_en ?? '',
    description_ar: entry.description_ar ?? '',
    description_en: entry.description_en ?? '',
    slug: entry.slug ?? '',
    is_published: Boolean(entry.is_published),
    sort_order: Number(entry.sort_order ?? 0),
    features_ar: entry.features_ar?.join('\n') ?? '',
    features_en: entry.features_en?.join('\n') ?? '',
    technologies_ar: entry.technologies_ar?.join('\n') ?? '',
    technologies_en: entry.technologies_en?.join('\n') ?? '',
    timeline_ar: entry.timeline_ar ?? '',
    timeline_en: entry.timeline_en ?? '',
    image_url: entry.image_url ?? '',
    project_url: entry.project_url ?? '',
    category_ar: entry.category_ar ?? '',
    category_en: entry.category_en ?? '',
    is_real_client_work: Boolean(entry.is_real_client_work),
    is_verified_real: Boolean(entry.is_verified_real),
    client_name_ar: entry.client_name_ar ?? '',
    client_name_en: entry.client_name_en ?? '',
    role_ar: entry.role_ar ?? '',
    role_en: entry.role_en ?? '',
    excerpt_ar: entry.excerpt_ar ?? '',
    excerpt_en: entry.excerpt_en ?? '',
    content_ar: entry.content_ar ?? '',
    content_en: entry.content_en ?? '',
    published_at: entry.published_at ?? null,
    category: entry.category ?? 'planning',
    reading_time: String(entry.reading_time ?? 5),
    cover_seed: entry.cover_seed ?? '',
    author: entry.author ?? 'Arcorbit Studio',
  }
}

export function AdminContentManager({
  table,
  focusId,
  action,
}: {
  table: AdminContentTable
  focusId?: string
  action?: string
}) {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const locale = i18n.resolvedLanguage === 'ar' ? 'ar' : 'en'
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<'all' | 'published' | 'drafts'>('all')
  const [langTab, setLangTab] = useState<'ar' | 'en'>('ar')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [values, setValues] = useState<AdminContentValues>({ ...EMPTY_VALUES })
  const [deleteTarget, setDeleteTarget] = useState<AdminContentEntry | null>(null)
  const [formError, setFormError] = useState('')
  const formRef = useRef<HTMLFormElement>(null)
  const handledKeyRef = useRef('')

  const tableLabel = t(`adminApp.nav.${table}`)
  const contentQuery = useQuery({
    queryKey: ['admin-content', table],
    queryFn: () => fetchAdminContent(table),
  })
  const entries = useMemo(() => contentQuery.data ?? [], [contentQuery.data])
  const editingEntry = editingId && editingId !== 'new' ? entries.find((entry) => entry.id === editingId) ?? null : null

  function openNew() {
    setEditingId('new')
    setValues({ ...EMPTY_VALUES })
    setLangTab('ar')
    setFormError('')
  }

  function openEntry(entry: AdminContentEntry) {
    setEditingId(entry.id)
    setValues(getEntryValues(entry))
    setLangTab('ar')
    setFormError('')
  }

  useEffect(() => {
    if (contentQuery.isPending) return
    const key = `${focusId ?? ''}:${action ?? ''}`
    if (handledKeyRef.current === key) return
    if (action === 'new') {
      handledKeyRef.current = key
      openNew()
      return
    }
    if (focusId) {
      const match = entries.find((entry) => entry.id === focusId)
      if (match) {
        handledKeyRef.current = key
        openEntry(match)
      } else {
        handledKeyRef.current = key
      }
    }
  }, [action, contentQuery.isPending, entries, focusId])

  useEffect(() => {
    if (action === 'new') formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [action, editingId])

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return entries.filter((entry) => {
      if (filter === 'published' && !entry.is_published) return false
      if (filter === 'drafts' && entry.is_published) return false
      if (!term) return true
      return (entry.title_ar ?? '').toLowerCase().includes(term) ||
        (entry.title_en ?? '').toLowerCase().includes(term) ||
        (entry.slug ?? '').toLowerCase().includes(term)
    })
  }, [entries, filter, search])

  const saveMutation = useMutation({
    mutationFn: (next: AdminContentValues) => saveAdminContent(table, next),
    onSuccess: async () => {
      setEditingId(null)
      setFormError('')
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-content', table] }),
        queryClient.invalidateQueries({ queryKey: ['admin-search'] }),
      ])
      toast.success(t('adminApp.content.saved'))
    },
    onError: (error) => {
      const message = error instanceof Error ? error.message : ''
      if (message === 'testimonial_confirmation_required') {
        setFormError(t('adminApp.content.testimonialGateHint'))
        toast.error(t('adminApp.content.testimonialAuthorRequired'))
        return
      }
      setFormError(t('adminApp.content.saveFailed'))
      toast.error(t('adminApp.content.saveFailed'))
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteAdminContent(table, id),
    onSuccess: async () => {
      setDeleteTarget(null)
      if (editingId && editingId !== 'new') setEditingId(null)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-content', table] }),
        queryClient.invalidateQueries({ queryKey: ['admin-search'] }),
      ])
      toast.success(t('adminApp.content.deleted'))
    },
    onError: () => toast.error(t('adminApp.content.deleteFailed')),
  })

  const imageMutation = useMutation({
    mutationFn: async (file: File) => {
      if (!user) throw new Error(t('adminApp.actionError'))
      if (file.size > IMAGE_LIMIT) throw new Error('image_too_large')
      const extension = file.name.split('.').pop()?.toLowerCase() ?? ''
      const contentType = extension === 'png'
        ? 'image/png'
        : extension === 'webp'
          ? 'image/webp'
          : ['jpg', 'jpeg'].includes(extension)
            ? 'image/jpeg'
            : null
      if (!contentType) throw new Error('image_type_error')
      const fileName = file.name
        .split(/[\\/]/)
        .pop()
        ?.replace(/[^a-zA-Z0-9._-]/g, '_')
        .slice(0, 120) || `image.${extension}`
      const path = `${user.id}/${crypto.randomUUID()}-${fileName}`
      const { error } = await supabase.storage
        .from('portfolio')
        .upload(path, file, { contentType, upsert: false })
      if (error) throw error
      return supabase.storage.from('portfolio').getPublicUrl(path).data.publicUrl
    },
    onSuccess: (url) => {
      setValues((current) => ({ ...current, image_url: url }))
      toast.success(t('adminApp.content.imageUploaded'))
    },
    onError: (error) => {
      const message = error instanceof Error ? error.message : ''
      if (message === 'image_too_large') toast.error(t('adminApp.content.imageTooLarge'))
      else if (message === 'image_type_error') toast.error(t('adminApp.content.imageTypeError'))
      else toast.error(t('adminApp.content.imageUploadFailed'))
    },
  })

  function chooseImage(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (file) imageMutation.mutate(file)
  }

  function setField<K extends keyof AdminContentValues>(key: K, value: AdminContentValues[K]) {
    setValues((current) => ({ ...current, [key]: value }))
  }

  function submitContent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError('')
    const next: AdminContentValues = {
      ...values,
      id: editingEntry?.id ?? '',
      title_ar: values.title_ar.trim(),
      title_en: values.title_en.trim(),
      slug: values.slug.trim(),
      published_at: editingEntry?.published_at ?? values.published_at ?? null,
    }
    if (!next.title_ar || !next.title_en || !next.slug) {
      setFormError(t('adminApp.content.validation'))
      return
    }
    if (!Number.isFinite(Number(next.sort_order))) {
      setFormError(t('adminApp.content.invalidOrder'))
      return
    }
    next.sort_order = Math.trunc(Number(next.sort_order))
    if (table === 'testimonials' && next.is_published) {
      if (!next.client_name_ar.trim() || !next.client_name_en.trim() || !next.is_verified_real) {
        setFormError(t('adminApp.content.testimonialGateHint'))
        toast.error(t('adminApp.content.testimonialAuthorRequired'))
        return
      }
    }
    saveMutation.mutate(next)
  }

  function togglePublish(entry: AdminContentEntry) {
    const next = getEntryValues(entry)
    next.is_published = !next.is_published
    if (table === 'testimonials' && next.is_published) {
      if (!next.client_name_ar.trim() || !next.client_name_en.trim() || !next.is_verified_real) {
        toast.error(t('adminApp.content.testimonialAuthorRequired'))
        openEntry(entry)
        return
      }
    }
    saveMutation.mutate(next)
  }

  function publicHref(entry: AdminContentEntry): string | null {
    if (table === 'services') return '/services'
    if (table === 'portfolio_items') return entry.slug ? `/portfolio/${entry.slug}` : '/portfolio'
    if (table === 'blog_posts') return entry.slug ? `/blog/${entry.slug}` : '/blog'
    return null
  }

  const isTestimonialReady = Boolean(
    values.client_name_ar.trim() && values.client_name_en.trim() && values.is_verified_real,
  )
  const publishBlocked = table === 'testimonials' && !isTestimonialReady

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{tableLabel}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{t('adminApp.content.itemsCount', { count: filtered.length })}</p>
        </div>
        <Button type="button" className="min-h-11" onClick={openNew}>
          <Plus aria-hidden="true" className="size-4" />
          {t('adminApp.content.newItem')}
        </Button>
      </header>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(26rem,1.05fr)]">
        <div className="space-y-3">
          <div className="flex flex-col gap-2 rounded-card border border-line bg-card p-3 sm:flex-row">
            <label className="relative min-w-0 flex-1">
              <span className="sr-only">{t('adminApp.content.searchPlaceholder')}</span>
              <Search aria-hidden="true" className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={t('adminApp.content.searchPlaceholder')}
                className={`${adminInputClass} ps-9`}
              />
            </label>
            <label className="sm:w-40">
              <span className="sr-only">{t('adminApp.status')}</span>
              <select
                value={filter}
                onChange={(event) => setFilter(event.target.value as 'all' | 'published' | 'drafts')}
                className={adminInputClass}
              >
                <option value="all">{t('adminApp.content.filterAll')}</option>
                <option value="published">{t('adminApp.content.filterPublished')}</option>
                <option value="drafts">{t('adminApp.content.filterDrafts')}</option>
              </select>
            </label>
          </div>

          <AdminQueryState
            loading={contentQuery.isPending}
            error={contentQuery.isError}
            empty={filtered.length === 0}
            onRetry={() => void contentQuery.refetch()}
            emptyTitle={entries.length === 0 ? t('adminApp.content.emptyTitle') : t('adminApp.content.searchEmpty')}
            emptyHint={entries.length === 0 ? t('adminApp.content.emptyHint') : undefined}
          >
            <ul className="space-y-2">
              {filtered.map((entry) => {
                const isDemo = (table === 'portfolio_items' && !entry.is_real_client_work) ||
                  (table === 'testimonials' && !entry.is_verified_real)
                const href = publicHref(entry)
                return (
                  <li
                    key={entry.id}
                    className={`rounded-card border p-3 sm:p-4 ${editingId === entry.id ? 'border-ring/60 bg-card-strong' : 'border-line bg-card'}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => openEntry(entry)}
                        className="min-h-11 min-w-0 flex-1 text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <span className="block truncate font-semibold">
                          {locale === 'ar' ? (entry.title_ar || entry.title_en) : (entry.title_en || entry.title_ar)}
                        </span>
                        <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                          {entry.slug} · {locale === 'ar' ? entry.title_en : entry.title_ar}
                        </span>
                      </button>
                      <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
                        {isDemo ? <AdminBadge tone="warning">{t('adminApp.content.demoBadge')}</AdminBadge> : null}
                        <AdminBadge tone={entry.is_published ? 'success' : 'neutral'}>
                          {entry.is_published ? t('adminApp.content.published') : t('adminApp.content.draft')}
                        </AdminBadge>
                      </div>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs text-muted-foreground">
                        {t('adminApp.content.order')}: {entry.sort_order}
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        <Button type="button" size="sm" variant="secondary" className="min-h-10" onClick={() => openEntry(entry)}>
                          {t('adminApp.edit')}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          className="min-h-10"
                          disabled={saveMutation.isPending}
                          onClick={() => togglePublish(entry)}
                        >
                          {entry.is_published ? t('adminApp.content.unpublish') : t('adminApp.content.publish')}
                        </Button>
                        {href && entry.is_published ? (
                          <a
                            href={href}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex min-h-10 items-center gap-1 rounded-button px-2 text-xs font-semibold text-accent-text hover:bg-card-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            <ExternalLink aria-hidden="true" className="size-3.5" />
                            {t('adminApp.content.openPublic')}
                          </a>
                        ) : null}
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="min-h-10"
                          onClick={() => setDeleteTarget(entry)}
                        >
                          <Trash2 aria-hidden="true" className="size-3.5" />
                          {t('adminApp.delete')}
                        </Button>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          </AdminQueryState>
        </div>

        <form
          ref={formRef}
          onSubmit={submitContent}
          className="scroll-mt-24 space-y-4 rounded-card border border-line bg-card p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-lg font-semibold">
              {editingEntry ? t('adminApp.content.editItem') : t('adminApp.content.newItem')}
            </h3>
            {!editingEntry ? (
              <span className="text-xs text-muted-foreground">{t('adminApp.content.newHint')}</span>
            ) : null}
          </div>

          <div role="tablist" aria-label={`${t('adminApp.content.arabic')} / ${t('adminApp.content.english')}`} className="grid grid-cols-2 gap-2">
            {(['ar', 'en'] as const).map((lang) => (
              <button
                key={lang}
                type="button"
                role="tab"
                aria-selected={langTab === lang}
                onClick={() => setLangTab(lang)}
                className={`min-h-11 rounded-button border px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  langTab === lang
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-line bg-background text-muted-foreground hover:text-foreground'
                }`}
              >
                {lang === 'ar' ? t('adminApp.content.arabic') : t('adminApp.content.english')}
              </button>
            ))}
          </div>

          <div className={langTab === 'ar' ? 'space-y-3' : 'hidden'}>
            <AdminField label={t('adminApp.content.titleAr')}>
              <input
                dir="rtl"
                value={values.title_ar}
                maxLength={200}
                onChange={(event) => setField('title_ar', event.target.value)}
                className={adminInputClass}
                required
              />
            </AdminField>
            <AdminField label={t('adminApp.content.descAr')}>
              <textarea
                dir="rtl"
                rows={3}
                value={values.description_ar}
                maxLength={3000}
                onChange={(event) => setField('description_ar', event.target.value)}
                className={adminTextareaClass}
              />
            </AdminField>
            {table === 'services' ? (
              <>
                <AdminField label={t('adminApp.content.featuresAr')}>
                  <textarea dir="rtl" rows={4} value={values.features_ar} onChange={(event) => setField('features_ar', event.target.value)} className={adminTextareaClass} />
                </AdminField>
                <AdminField label={t('adminApp.content.techAr')}>
                  <textarea dir="rtl" rows={3} value={values.technologies_ar} onChange={(event) => setField('technologies_ar', event.target.value)} className={adminTextareaClass} />
                </AdminField>
                <AdminField label={t('adminApp.content.timelineAr')}>
                  <input dir="rtl" value={values.timeline_ar} maxLength={200} onChange={(event) => setField('timeline_ar', event.target.value)} className={adminInputClass} />
                </AdminField>
              </>
            ) : null}
            {table === 'portfolio_items' ? (
              <AdminField label={t('adminApp.content.categoryAr')}>
                <input dir="rtl" value={values.category_ar} maxLength={120} onChange={(event) => setField('category_ar', event.target.value)} className={adminInputClass} />
              </AdminField>
            ) : null}
            {table === 'testimonials' ? (
              <>
                <AdminField label={t('adminApp.content.clientNameAr')}>
                  <input dir="rtl" value={values.client_name_ar} maxLength={160} onChange={(event) => setField('client_name_ar', event.target.value)} className={adminInputClass} />
                </AdminField>
                <AdminField label={t('adminApp.content.roleAr')}>
                  <input dir="rtl" value={values.role_ar} maxLength={160} onChange={(event) => setField('role_ar', event.target.value)} className={adminInputClass} />
                </AdminField>
              </>
            ) : null}
            {table === 'blog_posts' ? (
              <>
                <AdminField label={t('adminApp.content.excerptAr')}>
                  <textarea dir="rtl" rows={2} value={values.excerpt_ar} maxLength={600} onChange={(event) => setField('excerpt_ar', event.target.value)} className={adminTextareaClass} />
                </AdminField>
                <AdminField label={t('adminApp.content.contentAr')}>
                  <textarea dir="rtl" rows={8} value={values.content_ar} onChange={(event) => setField('content_ar', event.target.value)} className={adminTextareaClass} />
                </AdminField>
              </>
            ) : null}
          </div>

          <div className={langTab === 'en' ? 'space-y-3' : 'hidden'}>
            <AdminField label={t('adminApp.content.titleEn')}>
              <input
                dir="ltr"
                value={values.title_en}
                maxLength={200}
                onChange={(event) => setField('title_en', event.target.value)}
                className={adminInputClass}
                required
              />
            </AdminField>
            <AdminField label={t('adminApp.content.descEn')}>
              <textarea
                dir="ltr"
                rows={3}
                value={values.description_en}
                maxLength={3000}
                onChange={(event) => setField('description_en', event.target.value)}
                className={adminTextareaClass}
              />
            </AdminField>
            {table === 'services' ? (
              <>
                <AdminField label={t('adminApp.content.featuresEn')}>
                  <textarea dir="ltr" rows={4} value={values.features_en} onChange={(event) => setField('features_en', event.target.value)} className={adminTextareaClass} />
                </AdminField>
                <AdminField label={t('adminApp.content.techEn')}>
                  <textarea dir="ltr" rows={3} value={values.technologies_en} onChange={(event) => setField('technologies_en', event.target.value)} className={adminTextareaClass} />
                </AdminField>
                <AdminField label={t('adminApp.content.timelineEn')}>
                  <input dir="ltr" value={values.timeline_en} maxLength={200} onChange={(event) => setField('timeline_en', event.target.value)} className={adminInputClass} />
                </AdminField>
              </>
            ) : null}
            {table === 'portfolio_items' ? (
              <AdminField label={t('adminApp.content.categoryEn')}>
                <input dir="ltr" value={values.category_en} maxLength={120} onChange={(event) => setField('category_en', event.target.value)} className={adminInputClass} />
              </AdminField>
            ) : null}
            {table === 'testimonials' ? (
              <>
                <AdminField label={t('adminApp.content.clientNameEn')}>
                  <input dir="ltr" value={values.client_name_en} maxLength={160} onChange={(event) => setField('client_name_en', event.target.value)} className={adminInputClass} />
                </AdminField>
                <AdminField label={t('adminApp.content.roleEn')}>
                  <input dir="ltr" value={values.role_en} maxLength={160} onChange={(event) => setField('role_en', event.target.value)} className={adminInputClass} />
                </AdminField>
              </>
            ) : null}
            {table === 'blog_posts' ? (
              <>
                <AdminField label={t('adminApp.content.excerptEn')}>
                  <textarea dir="ltr" rows={2} value={values.excerpt_en} maxLength={600} onChange={(event) => setField('excerpt_en', event.target.value)} className={adminTextareaClass} />
                </AdminField>
                <AdminField label={t('adminApp.content.contentEn')}>
                  <textarea dir="ltr" rows={8} value={values.content_en} onChange={(event) => setField('content_en', event.target.value)} className={adminTextareaClass} />
                </AdminField>
              </>
            ) : null}
          </div>

          <div className="grid gap-3 border-t border-line pt-4 sm:grid-cols-2">
            <AdminField label={t('adminApp.content.slug')} hint={t('adminApp.content.slugHint')}>
              <input
                dir="ltr"
                value={values.slug}
                maxLength={160}
                onChange={(event) => setField('slug', event.target.value)}
                className={adminInputClass}
                required
              />
            </AdminField>
            <AdminField label={t('adminApp.content.order')} hint={t('adminApp.content.orderHint')}>
              <input
                type="number"
                value={values.sort_order}
                onChange={(event) => setField('sort_order', Number(event.target.value))}
                className={adminInputClass}
              />
            </AdminField>
          </div>

          {table === 'portfolio_items' ? (
            <div className="space-y-3 border-t border-line pt-4">
              <AdminField label={t('adminApp.content.projectUrl')}>
                <input
                  dir="ltr"
                  type="url"
                  value={values.project_url}
                  maxLength={500}
                  onChange={(event) => setField('project_url', event.target.value)}
                  className={adminInputClass}
                />
              </AdminField>
              <AdminField label={t('adminApp.content.imageUrl')}>
                <input
                  dir="ltr"
                  value={values.image_url}
                  maxLength={500}
                  onChange={(event) => setField('image_url', event.target.value)}
                  className={adminInputClass}
                />
              </AdminField>
              <ImageUpload
                busy={imageMutation.isPending}
                label={imageMutation.isPending ? t('adminApp.saving') : values.image_url ? t('adminApp.content.chooseImage') : t('adminApp.content.uploadImage')}
                onSelect={chooseImage}
              />
              <p className="text-xs text-muted-foreground">{t('adminApp.content.imageHint')}</p>
              {values.image_url ? (
                <img src={values.image_url} alt="" className="h-32 w-full rounded-card border border-line object-cover" />
              ) : null}
              <div className="flex items-start justify-between gap-3 rounded-button border border-line bg-background p-3">
                <div>
                  <p className="text-sm font-medium">{t('adminApp.content.realWork')}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{t('adminApp.content.realWorkHint')}</p>
                </div>
                <AdminToggle
                  checked={values.is_real_client_work}
                  onChange={(checked) => setField('is_real_client_work', checked)}
                  label={t('adminApp.content.realWork')}
                />
              </div>
              {!values.is_real_client_work ? (
                <p><AdminBadge tone="warning">{t('adminApp.content.demoBadge')}</AdminBadge></p>
              ) : null}
            </div>
          ) : null}

          {table === 'blog_posts' ? (
            <div className="space-y-3 border-t border-line pt-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <AdminField label={t('adminApp.content.blogCategory')} hint={t('adminApp.content.categoryHint')}>
                  <input dir="ltr" value={values.category} maxLength={80} onChange={(event) => setField('category', event.target.value)} className={adminInputClass} />
                </AdminField>
                <AdminField label={t('adminApp.content.readingTime')}>
                  <input type="number" min={1} max={60} value={values.reading_time} onChange={(event) => setField('reading_time', event.target.value)} className={adminInputClass} />
                </AdminField>
                <AdminField label={t('adminApp.content.coverSeed')}>
                  <input dir="ltr" value={values.cover_seed} maxLength={120} onChange={(event) => setField('cover_seed', event.target.value)} className={adminInputClass} />
                </AdminField>
                <AdminField label={t('adminApp.content.author')}>
                  <input value={values.author} maxLength={120} onChange={(event) => setField('author', event.target.value)} className={adminInputClass} />
                </AdminField>
              </div>
              <AdminField label={t('adminApp.content.imageUrl')}>
                <input
                  dir="ltr"
                  value={values.image_url}
                  maxLength={500}
                  onChange={(event) => setField('image_url', event.target.value)}
                  className={adminInputClass}
                />
              </AdminField>
              <ImageUpload
                busy={imageMutation.isPending}
                label={imageMutation.isPending ? t('adminApp.saving') : values.image_url ? t('adminApp.content.chooseImage') : t('adminApp.content.uploadImage')}
                onSelect={chooseImage}
              />
              <p className="text-xs text-muted-foreground">{t('adminApp.content.imageHint')}</p>
              {values.image_url ? (
                <img src={values.image_url} alt="" className="h-32 w-full rounded-card border border-line object-cover" />
              ) : null}
            </div>
          ) : null}

          {table === 'testimonials' ? (
            <div className="space-y-3 border-t border-line pt-4">
              <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-button border border-line bg-background p-3">
                <input
                  type="checkbox"
                  checked={values.is_verified_real}
                  onChange={(event) => {
                    const checked = event.target.checked
                    setValues((current) => ({
                      ...current,
                      is_verified_real: checked,
                      is_published: checked ? current.is_published : false,
                    }))
                  }}
                  className="mt-0.5 size-4 accent-primary"
                />
                <span>
                  <span className="block text-sm font-medium">{t('adminApp.content.testimonialConfirm')}</span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">{t('adminApp.content.testimonialGateHint')}</span>
                </span>
              </label>
              {values.is_published && !values.is_verified_real ? (
                <p role="alert" className="text-sm text-danger">{t('adminApp.content.testimonialAuthorRequired')}</p>
              ) : null}
              {!values.is_verified_real ? (
                <p><AdminBadge tone="warning">{t('adminApp.content.demoBadge')}</AdminBadge></p>
              ) : null}
            </div>
          ) : null}

          <div className="flex items-start justify-between gap-3 border-t border-line pt-4">
            <div>
              <p className="text-sm font-medium">{values.is_published ? t('adminApp.content.published') : t('adminApp.content.draft')}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {publishBlocked ? t('adminApp.content.testimonialGateHint') : t('adminApp.content.publishToggleHint')}
              </p>
            </div>
            <AdminToggle
              checked={values.is_published}
              onChange={(checked) => setField('is_published', checked)}
              disabled={publishBlocked}
              label={t('adminApp.content.publish')}
            />
          </div>
          {table === 'testimonials' && values.is_published && !isTestimonialReady ? (
            <p role="alert" className="text-sm text-danger">{t('adminApp.content.testimonialGateHint')}</p>
          ) : null}
          {formError ? <p role="alert" className="rounded-button border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-700 dark:text-red-300">{formError}</p> : null}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" className="min-h-11" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? t('adminApp.saving') : t('adminApp.save')}
            </Button>
            {editingId ? (
              <Button type="button" variant="secondary" className="min-h-11" onClick={() => { setEditingId(null); setValues({ ...EMPTY_VALUES }); setFormError('') }}>
                {t('adminApp.cancel')}
              </Button>
            ) : null}
          </div>
        </form>
      </div>

      <AdminConfirmDialog
        open={Boolean(deleteTarget)}
        title={t('adminApp.content.deleteTitle')}
        message={t('adminApp.content.deleteConfirm')}
        confirmLabel={t('adminApp.delete')}
        cancelLabel={t('adminApp.cancel')}
        busy={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.id)
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}

function ImageUpload({
  busy,
  label,
  onSelect,
}: {
  busy: boolean
  label: string
  onSelect: (event: ChangeEvent<HTMLInputElement>) => void
}) {
  return (
    <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-button border border-line px-3 text-sm focus-within:ring-2 focus-within:ring-ring">
      <ImagePlus aria-hidden="true" className="size-4" />
      {label}
      <input
        type="file"
        accept=".png,.jpg,.jpeg,.webp"
        className="sr-only"
        disabled={busy}
        onChange={onSelect}
      />
    </label>
  )
}
