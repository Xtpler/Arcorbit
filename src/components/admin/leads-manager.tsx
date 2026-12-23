import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Download } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'
import { toast } from 'sonner'

import { ContentState } from '@/components/content/content-state'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/use-auth'
import {
  fetchAdminLeadNotes,
  fetchAdminLeads,
  saveAdminLeadNotes,
  updateAdminLead,
} from '@/lib/supabase/admin'
import { supabase } from '@/lib/supabase/client'
import type { Json, ProjectRequestStatus } from '@/lib/supabase/database.types'

const LEAD_STATUSES = ['new', 'contacted', 'in_progress', 'closed'] as const
const leadUpdateSchema = z.object({
  status: z.enum(LEAD_STATUSES),
  quote: z.string().trim().max(1000),
  notes: z.string().trim().max(3000),
})

function asRecord(value: Json): Record<string, Json | undefined> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return {}
  }
  return value
}

function recordString(record: Record<string, Json | undefined>, key: string): string {
  const value = record[key]
  return typeof value === 'string' ? value : ''
}

function recordList(record: Record<string, Json | undefined>, key: string): string[] {
  const value = record[key]
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : []
}

export function LeadsManager() {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const [actionError, setActionError] = useState('')
  const leadsQuery = useQuery({
    queryKey: ['admin-leads'],
    queryFn: fetchAdminLeads,
  })
  const notesQuery = useQuery({
    queryKey: ['admin-lead-notes', leadsQuery.data?.map((lead) => lead.id)],
    queryFn: () => fetchAdminLeadNotes(leadsQuery.data?.map((lead) => lead.id) ?? []),
    enabled: Boolean(leadsQuery.data),
  })
  const updateMutation = useMutation({
    mutationFn: async (values: { id: string; status: ProjectRequestStatus; quote: string | null; notes: string }) => {
      if (!user) throw new Error(t('admin.accessError'))
      await updateAdminLead(values.id, values.status, values.quote)
      await saveAdminLeadNotes(values.id, user.id, values.notes)
    },
    onSuccess: async () => {
      setActionError('')
      await queryClient.invalidateQueries({ queryKey: ['admin-leads'] })
      await queryClient.invalidateQueries({ queryKey: ['admin-lead-notes'] })
      toast.success(t('admin.saved'))
    },
    onError: () => {
      setActionError(t('admin.actionError'))
      toast.error(t('admin.actionError'))
    },
  })
  const [downloadError, setDownloadError] = useState('')

  async function downloadAttachment(path: string) {
    setDownloadError('')
    try {
      const { data, error } = await supabase.storage
        .from('project-files')
        .createSignedUrl(path, 60)
      if (error) {
        setDownloadError(t('admin.actionError'))
        return
      }
      const anchor = document.createElement('a')
      anchor.href = data.signedUrl
      anchor.target = '_blank'
      anchor.rel = 'noreferrer'
      anchor.click()
    } catch {
      setDownloadError(t('admin.actionError'))
    }
  }

  function saveLead(event: FormEvent<HTMLFormElement>, id: string) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const parsed = leadUpdateSchema.safeParse({
      status: formData.get('status'),
      quote: formData.get('quote'),
      notes: formData.get('admin_notes'),
    })
    if (!parsed.success) {
      setActionError(t('admin.actionError'))
      return
    }
    updateMutation.mutate({
      id,
      status: parsed.data.status,
      quote: parsed.data.quote || null,
      notes: parsed.data.notes,
    })
  }

  const notesByRequestId = new Map(
    (notesQuery.data ?? []).map((note) => [note.request_id, note.notes]),
  )
  const dateFormatter = new Intl.DateTimeFormat(i18n.resolvedLanguage, {
    dateStyle: 'medium',
    timeStyle: 'short',
  })

  return (
    <section>
      <h1 className="text-2xl font-semibold">{t('admin.leads')}</h1>
      <div className="mt-4">
        <ContentState
          loading={leadsQuery.isPending}
          error={leadsQuery.isError || (Boolean(leadsQuery.data) && notesQuery.isError)}
          empty={false}
        />
        {leadsQuery.data?.length === 0 && !leadsQuery.isPending && !leadsQuery.isError ? (
          <p className="rounded-card border border-line bg-card p-5 text-sm text-muted-foreground">
            {t('admin.empty')}
          </p>
        ) : null}
        {leadsQuery.data?.map((lead) => {
          const scope = asRecord(lead.scope)
          const techChoice = asRecord(lead.tech_choice)
          const timeline = asRecord(lead.timeline)
          const details = asRecord(lead.details)
          const pages = recordList(scope, 'pages')
          const features = recordList(scope, 'features')
          const stack = ['frontend', 'backend', 'database', 'mobile']
            .map((key) => recordString(techChoice, key))
            .filter(Boolean)
          const references = recordList(details, 'references')
          const previewId = recordString(details, 'previewId')

          return (
          <article key={lead.id} className="mt-4 rounded-card border border-line bg-card p-5">
            <header className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold">{lead.name}</h2>
                <time className="mt-1 block text-xs text-muted-foreground">
                  {dateFormatter.format(new Date(lead.created_at))}
                </time>
              </div>
              {lead.attachment_path ? (
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => void downloadAttachment(lead.attachment_path!)}
                >
                  <Download aria-hidden="true" className="size-4" />
                  {t('admin.downloadAttachment')}
                </Button>
              ) : null}
            </header>
            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              {lead.email ? (
                <div>
                  <dt className="text-xs text-muted-foreground">{t('admin.email')}</dt>
                  <dd dir="ltr" className="selectable mt-1 text-start">{lead.email}</dd>
                </div>
              ) : null}
              {[lead.whatsapp, lead.telegram, lead.phone].filter(Boolean).length > 0 ? (
                <div>
                  <dt className="text-xs text-muted-foreground">{t('admin.contact')}</dt>
                  <dd dir="ltr" className="selectable mt-1 text-start">
                    {[lead.whatsapp, lead.telegram, lead.phone].filter(Boolean).join(' · ')}
                  </dd>
                </div>
              ) : null}
              {lead.service ? <Detail label={t('admin.service')} value={t(`start.projectTypes.${lead.service}`, { defaultValue: lead.service })} /> : null}
              <Detail
                label={t('admin.expectedUsers')}
                value={t(`start.options.users.${recordString(scope, 'expectedUsers')}`, { defaultValue: recordString(scope, 'expectedUsers') || t('start.notSelected') })}
              />
              <Detail
                label={t('admin.projectStage')}
                value={t(`start.options.${recordString(scope, 'projectStage')}`, { defaultValue: recordString(scope, 'projectStage') || t('start.notSelected') })}
              />
              {previewId ? (
                <div>
                  <dt className="text-xs text-muted-foreground">{t('admin.previewId')}</dt>
                  <dd dir="ltr" className="selectable mt-1 break-all text-start">{previewId}</dd>
                </div>
              ) : null}
            </dl>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <BriefSection
                title={t('admin.briefScope')}
                items={[
                  ...pages.map((item) => t(`start.modules.${item}`, { defaultValue: item })),
                  ...features.map((item) => t(`start.features.${item}`, { defaultValue: item })),
                ]}
                emptyLabel={t('start.notSelected')}
              />
              <BriefSection
                title={t('admin.technology')}
                items={recordString(techChoice, 'mode') === 'recommend'
                  ? [t('start.options.recommend')]
                  : stack}
                emptyLabel={t('start.notSelected')}
              />
              <BriefSection
                title={t('admin.timeline')}
                items={[
                  recordString(timeline, 'targetDate'),
                  t(`start.options.${recordString(timeline, 'flexibility')}`, { defaultValue: recordString(timeline, 'flexibility') }),
                  t(`start.options.${recordString(timeline, 'deliveryPlan')}`, { defaultValue: recordString(timeline, 'deliveryPlan') }),
                ].filter(Boolean)}
                emptyLabel={t('start.notSelected')}
              />
              <BriefSection
                title={t('admin.briefDetails')}
                items={references}
                description={recordString(details, 'description') || lead.idea}
                emptyLabel={t('start.notSelected')}
              />
            </div>
            <form
              className="mt-4 grid gap-3 sm:grid-cols-[10rem_minmax(0,1fr)_minmax(12rem,1fr)_auto]"
              onSubmit={(event) => saveLead(event, lead.id)}
            >
              <label className="text-sm font-medium">
                {t('admin.status')}
                <select
                  name="status"
                  defaultValue={lead.status}
                  className="mt-1 h-10 w-full rounded-button border border-line bg-background px-3 text-sm"
                >
                  {LEAD_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {t(`admin.statusLabels.${status}`)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm font-medium">
                {t('admin.quote')}
                <input
                  name="quote"
                  defaultValue={lead.quote ?? ''}
                  maxLength={1000}
                  className="mt-1 h-10 w-full rounded-button border border-line bg-background px-3 text-sm"
                />
              </label>
              <label className="text-sm font-medium">
                {t('admin.adminNotes')}
                <input
                  name="admin_notes"
                  defaultValue={notesByRequestId.get(lead.id) ?? ''}
                  maxLength={3000}
                  className="mt-1 h-10 w-full rounded-button border border-line bg-background px-3 text-sm"
                />
              </label>
              <div className="flex items-end">
                <Button type="submit" size="sm" disabled={updateMutation.isPending}>
                  {updateMutation.isPending ? t('admin.saving') : t('admin.save')}
                </Button>
              </div>
            </form>
          </article>
          )
        })}
      </div>
      {actionError || downloadError ? (
        <p role="alert" className="mt-4 text-sm text-glow">
          {actionError || downloadError}
        </p>
      ) : null}
    </section>
  )
}

function BriefSection({
  title,
  items,
  description,
  emptyLabel,
}: {
  title: string
  items: string[]
  description?: string
  emptyLabel: string
}) {
  return (
    <section className="min-w-0 rounded-button border border-line bg-background p-3">
      <h3 className="text-xs font-medium text-muted-foreground">{title}</h3>
      {description ? (
        <p dir="auto" className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed">
          {description}
        </p>
      ) : null}
      <ul className="mt-2 space-y-1 text-sm">
        {(items.length ? items : [emptyLabel]).map((item, index) => (
          <li key={`${item}-${index}`} className="break-words" dir="auto">{item}</li>
        ))}
      </ul>
    </section>
  )
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1">{value}</dd>
    </div>
  )
}
