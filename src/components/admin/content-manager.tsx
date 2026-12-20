import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { ContentState } from '@/components/content/content-state'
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

interface ContentManagerProps {
  table: AdminContentTable
}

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

function getTableLabelKey(table: AdminContentTable): string {
  if (table === 'portfolio_items') return 'admin.portfolio'
  if (table === 'blog_posts') return 'admin.blog'
  return `admin.${table}`
}

function getEntryValues(entry: AdminContentEntry | null): AdminContentValues {
  if (!entry) {
    return EMPTY_VALUES
  }
  return {
    ...EMPTY_VALUES,
    ...entry,
    features_ar: entry.features_ar?.join('\n') ?? '',
    features_en: entry.features_en?.join('\n') ?? '',
    technologies_ar: entry.technologies_ar?.join('\n') ?? '',
    technologies_en: entry.technologies_en?.join('\n') ?? '',
    image_url: entry.image_url ?? '',
    project_url: entry.project_url ?? '',
    category_ar: entry.category_ar ?? '',
    category_en: entry.category_en ?? '',
    is_real_client_work: entry.is_real_client_work ?? false,
    published_at: entry.published_at ?? null,
    category: entry.category ?? 'planning',
    reading_time: String(entry.reading_time ?? 5),
    cover_seed: entry.cover_seed ?? entry.slug,
    author: entry.author ?? 'Arcorbit Studio',
  }
}

export function AdminContentManager({ table }: ContentManagerProps) {
  const { t } = useTranslation()
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState<AdminContentEntry | null>(null)
  const [actionError, setActionError] = useState('')
  const formRef = useRef<HTMLFormElement>(null)
  const contentQuery = useQuery({
    queryKey: ['admin-content', table],
    queryFn: () => fetchAdminContent(table),
  })
  const saveMutation = useMutation({
    mutationFn: (values: AdminContentValues) => saveAdminContent(table, values),
    onSuccess: async () => {
      setEditing(null)
      setActionError('')
      await queryClient.invalidateQueries({ queryKey: ['admin-content', table] })
      toast.success(t('admin.saved'))
    },
    onError: () => {
      setActionError(t('admin.actionError'))
      toast.error(t('admin.actionError'))
    },
  })
  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteAdminContent(table, id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin-content', table] })
      toast.success(t('admin.deleted'))
    },
    onError: () => {
      setActionError(t('admin.actionError'))
      toast.error(t('admin.actionError'))
    },
  })
  const imageMutation = useMutation({
    mutationFn: async (file: File) => {
      if (!user) {
        throw new Error(t('admin.actionError'))
      }
      if (file.size > 10 * 1024 * 1024) {
        throw new Error(t('admin.imageTooLarge'))
      }
      const extension = file.name.split('.').pop()?.toLowerCase() ?? ''
      const contentType = extension === 'png'
        ? 'image/png'
        : extension === 'webp'
          ? 'image/webp'
          : ['jpg', 'jpeg'].includes(extension)
            ? 'image/jpeg'
            : null
      if (!contentType) {
        throw new Error(t('admin.imageTypeError'))
      }
      const fileName = file.name
        .split(/[\\/]/)
        .pop()
        ?.replace(/[^a-zA-Z0-9._-]/g, '_')
        .slice(0, 120) || `image.${extension}`
      const path = `${user.id}/${crypto.randomUUID()}-${fileName}`
      const { error } = await supabase.storage
        .from('portfolio')
        .upload(path, file, { contentType, upsert: false })
      if (error) {
        throw error
      }
      return supabase.storage.from('portfolio').getPublicUrl(path).data.publicUrl
    },
    onSuccess: (url) => {
      toast.success(t('notifications.uploaded'))
      const imageInput = formRef.current?.elements.namedItem('image_url')
      if (imageInput instanceof HTMLInputElement) {
        imageInput.value = url
      }
    },
    onError: () => {
      setActionError(t('admin.actionError'))
      toast.error(t('notifications.uploadFailed'))
    },
  })

  const values = getEntryValues(editing)
  const tableLabel = t(getTableLabelKey(table))

  function submitContent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setActionError('')
    const formData = new FormData(event.currentTarget)
    const order = Number(formData.get('sort_order') ?? 0)
    if (!Number.isFinite(order)) {
      setActionError(t('admin.actionError'))
      return
    }
    const value = { ...EMPTY_VALUES, id: editing?.id ?? '', sort_order: order }
    for (const key of Object.keys(EMPTY_VALUES) as (keyof AdminContentValues)[]) {
      if (
        key === 'id' ||
        key === 'sort_order' ||
        key === 'is_published' ||
        key === 'is_real_client_work' ||
        key === 'published_at'
      ) {
        continue
      }
      value[key] = String(formData.get(key) ?? '') as never
    }
    value.is_published = formData.get('is_published') === 'on'
    value.is_real_client_work = formData.get('is_real_client_work') === 'on'
    value.published_at = editing?.published_at ?? null
    saveMutation.mutate(value)
  }

  function removeEntry(entry: AdminContentEntry) {
    if (window.confirm(t('admin.confirmDelete'))) {
      deleteMutation.mutate(entry.id)
    }
  }

  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-accent-text">{t('admin.contentType')}</p>
          <h1 className="mt-1 text-2xl font-semibold">{tableLabel}</h1>
        </div>
        <Button type="button" variant="secondary" onClick={() => setEditing(null)}>
          {t('admin.createContent')}
        </Button>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(24rem,1fr)]">
        <div>
          <ContentState
            loading={contentQuery.isPending}
            error={contentQuery.isError}
            empty={false}
          />
          {contentQuery.data?.length === 0 && !contentQuery.isError ? (
            <p className="mt-3 rounded-card border border-line bg-card p-4 text-sm text-muted-foreground">
              {t('admin.empty')}
            </p>
          ) : null}
          {contentQuery.data && contentQuery.data.length > 0 ? (
            <ul className="space-y-2">
              {contentQuery.data.map((entry) => (
                <li
                  key={entry.id}
                  className="flex items-center justify-between gap-3 rounded-card border border-line bg-card p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium">
                      {entry.title_en} <span className="text-muted-foreground">/</span> {entry.title_ar}
                    </p>
                    <p className="mt-1 truncate text-xs text-muted-foreground">
                      {entry.slug} · {entry.is_published ? t('admin.published') : t('admin.draft')}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <Button type="button" size="sm" variant="secondary" onClick={() => setEditing(entry)}>
                      {t('admin.edit')}
                    </Button>
                    <Button type="button" size="sm" variant="ghost" onClick={() => removeEntry(entry)}>
                      {t('admin.delete')}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <form
          ref={formRef}
          key={editing?.id ?? 'new'}
          onSubmit={submitContent}
          className="space-y-3 rounded-card border border-line bg-card p-4"
        >
          <h2 className="text-lg font-semibold">
            {editing ? t('admin.editContent') : t('admin.createContent')}
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t('admin.titleArabic')} name="title_ar" value={values.title_ar} required />
            <Field label={t('admin.titleEnglish')} name="title_en" value={values.title_en} required />
            <Field label={t('admin.slug')} name="slug" value={values.slug} required />
            <Field label={t('admin.sortOrder')} name="sort_order" value={String(values.sort_order)} type="number" />
          </div>
          <Field label={t('admin.descriptionArabic')} name="description_ar" value={values.description_ar} multiline />
          <Field label={t('admin.descriptionEnglish')} name="description_en" value={values.description_en} multiline />

          {table === 'services' ? (
            <>
              <Field label={t('admin.featuresArabic')} name="features_ar" value={values.features_ar} multiline />
              <Field label={t('admin.featuresEnglish')} name="features_en" value={values.features_en} multiline />
              <Field label={t('admin.technologiesArabic')} name="technologies_ar" value={values.technologies_ar} multiline />
              <Field label={t('admin.technologiesEnglish')} name="technologies_en" value={values.technologies_en} multiline />
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label={t('admin.timelineArabic')} name="timeline_ar" value={values.timeline_ar} />
                <Field label={t('admin.timelineEnglish')} name="timeline_en" value={values.timeline_en} />
              </div>
            </>
          ) : null}
          {table === 'portfolio_items' ? (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label={t('admin.categoryArabic')} name="category_ar" value={values.category_ar} />
                <Field label={t('admin.categoryEnglish')} name="category_en" value={values.category_en} />
                <Field label={t('admin.projectUrl')} name="project_url" value={values.project_url} />
              </div>
              <Field label={t('admin.imageUrl')} name="image_url" value={values.image_url} />
              <ImageUpload
                busy={imageMutation.isPending}
                label={t('admin.uploadImage')}
                onSelect={(file) => imageMutation.mutate(file)}
              />
              <label className="flex items-center gap-2 rounded-button border border-line bg-background px-3 py-2 text-sm">
                <input
                  type="checkbox"
                  name="is_real_client_work"
                  defaultChecked={values.is_real_client_work}
                />
                {t('admin.realClientWork')}
              </label>
            </>
          ) : null}
          {table === 'testimonials' ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t('admin.clientNameArabic')} name="client_name_ar" value={values.client_name_ar} required />
              <Field label={t('admin.clientNameEnglish')} name="client_name_en" value={values.client_name_en} required />
              <Field label={t('admin.roleArabic')} name="role_ar" value={values.role_ar} />
              <Field label={t('admin.roleEnglish')} name="role_en" value={values.role_en} />
            </div>
          ) : null}
          {table === 'blog_posts' ? (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label={t('admin.blogCategory')} name="category" value={values.category} />
                <Field label={t('admin.readingTime')} name="reading_time" value={values.reading_time} type="number" />
                <Field label={t('admin.coverSeed')} name="cover_seed" value={values.cover_seed} />
                <Field label={t('admin.author')} name="author" value={values.author} />
              </div>
              <Field label={t('admin.excerptArabic')} name="excerpt_ar" value={values.excerpt_ar} multiline />
              <Field label={t('admin.excerptEnglish')} name="excerpt_en" value={values.excerpt_en} multiline />
              <Field label={t('admin.contentArabic')} name="content_ar" value={values.content_ar} multiline />
              <Field label={t('admin.contentEnglish')} name="content_en" value={values.content_en} multiline />
              <Field label={t('admin.imageUrl')} name="image_url" value={values.image_url} />
              <ImageUpload
                busy={imageMutation.isPending}
                label={t('admin.uploadImage')}
                onSelect={(file) => imageMutation.mutate(file)}
              />
            </>
          ) : null}

          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              name="is_published"
              defaultChecked={values.is_published}
              className="size-4 accent-cyan"
            />
            {t('admin.published')}
          </label>
          {actionError ? <p role="alert" className="text-sm text-glow">{actionError}</p> : null}
          <Button type="submit" disabled={saveMutation.isPending}>
            {saveMutation.isPending ? t('admin.saving') : t('admin.save')}
          </Button>
        </form>
      </div>
    </section>
  )
}

function Field({
  label,
  name,
  value,
  type = 'text',
  multiline = false,
  required = false,
}: {
  label: string
  name: keyof AdminContentValues
  value: string
  type?: string
  multiline?: boolean
  required?: boolean
}) {
  const fieldClass =
    'mt-1 block w-full rounded-button border border-line bg-background px-3 py-2 text-sm'
  return (
    <label className="block text-sm font-medium">
      {label}
      {multiline ? (
        <textarea
          name={name}
          defaultValue={value}
          rows={3}
          dir="auto"
          className={fieldClass}
          required={required}
        />
      ) : (
        <input
          name={name}
          type={type}
          defaultValue={value}
          dir="auto"
          className={`${fieldClass} h-10`}
          required={required}
        />
      )}
    </label>
  )
}

function ImageUpload({
  busy,
  label,
  onSelect,
}: {
  busy: boolean
  label: string
  onSelect: (file: File) => void
}) {
  return (
    <label className="inline-flex cursor-pointer items-center rounded-button border border-line px-3 py-2 text-sm focus-within:ring-2 focus-within:ring-ring">
      {label}
      <input
        type="file"
        accept=".png,.jpg,.jpeg,.webp"
        className="sr-only"
        disabled={busy}
        onChange={(event) => {
          const file = event.currentTarget.files?.[0]
          event.currentTarget.value = ''
          if (file) onSelect(file)
        }}
      />
    </label>
  )
}
