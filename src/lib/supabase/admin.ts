import { supabase } from '@/lib/supabase/client'
import type { ContentEntry } from '@/lib/content'
import type {
  Json,
  ProjectRequestStatus,
  ProjectStatus,
} from '@/lib/supabase/database.types'

export const adminContentTables = [
  'services',
  'portfolio_items',
  'blog_posts',
  'testimonials',
] as const

export type AdminContentTable = (typeof adminContentTables)[number]

export interface AdminContentValues {
  id: string
  title_ar: string
  title_en: string
  description_ar: string
  description_en: string
  slug: string
  is_published: boolean
  sort_order: number
  features_ar: string
  features_en: string
  technologies_ar: string
  technologies_en: string
  timeline_ar: string
  timeline_en: string
  image_url: string
  project_url: string
  category_ar: string
  category_en: string
  is_real_client_work: boolean
  client_name_ar: string
  client_name_en: string
  role_ar: string
  role_en: string
  excerpt_ar: string
  excerpt_en: string
  content_ar: string
  content_en: string
  published_at: string | null
  category: string
  reading_time: string
  cover_seed: string
  author: string
}

export type AdminContentEntry = ContentEntry & {
  technologies_ar?: string[]
  technologies_en?: string[]
  project_url?: string | null
  published_at?: string | null
}

function splitLines(value: string): string[] {
  return value
    .split(/\r?\n/)
    .map((item) => item.trim())
    .filter(Boolean)
}

function contentBase(value: AdminContentValues) {
  return {
    id: value.id || crypto.randomUUID(),
    title_ar: value.title_ar.trim(),
    title_en: value.title_en.trim(),
    description_ar: value.description_ar.trim(),
    description_en: value.description_en.trim(),
    slug: value.slug.trim(),
    is_published: value.is_published,
    sort_order: value.sort_order,
  }
}

export async function fetchAdminContent(
  table: AdminContentTable,
): Promise<AdminContentEntry[]> {
  const { data, error } = await supabase
    .from(table)
    .select('*')
    .order('sort_order', { ascending: true })
    .returns<AdminContentEntry[]>()

  if (error) {
    throw error
  }
  return data
}

export async function saveAdminContent(
  table: AdminContentTable,
  value: AdminContentValues,
): Promise<void> {
  const base = contentBase(value)
  const isPublished = value.is_published
  switch (table) {
    case 'services': {
      const { error } = await supabase.from('services').upsert({
        ...base,
        features_ar: splitLines(value.features_ar),
        features_en: splitLines(value.features_en),
        technologies_ar: splitLines(value.technologies_ar),
        technologies_en: splitLines(value.technologies_en),
        timeline_ar: value.timeline_ar.trim(),
        timeline_en: value.timeline_en.trim(),
      })
      if (error) throw error
      return
    }
    case 'portfolio_items': {
      const { error } = await supabase.from('portfolio_items').upsert({
        ...base,
        image_url: value.image_url.trim() || null,
        project_url: value.project_url.trim() || null,
        category_ar: value.category_ar.trim() || null,
        category_en: value.category_en.trim() || null,
        is_real_client_work: value.is_real_client_work,
      })
      if (error) throw error
      return
    }
    case 'blog_posts': {
      const { error } = await supabase.from('blog_posts').upsert({
        ...base,
        excerpt_ar: value.excerpt_ar.trim(),
        excerpt_en: value.excerpt_en.trim(),
        content_ar: value.content_ar.trim(),
        content_en: value.content_en.trim(),
        category: value.category.trim() || 'planning',
        reading_time: Math.min(60, Math.max(1, Number(value.reading_time) || 5)),
        cover_seed: value.cover_seed.trim() || base.slug,
        author: value.author.trim() || 'Arcorbit Studio',
        published_at: isPublished
          ? value.published_at ?? new Date().toISOString()
          : null,
      })
      if (error) throw error
      return
    }
    case 'testimonials': {
      const { error } = await supabase.from('testimonials').upsert({
        ...base,
        client_name_ar: value.client_name_ar.trim(),
        client_name_en: value.client_name_en.trim(),
        role_ar: value.role_ar.trim(),
        role_en: value.role_en.trim(),
      })
      if (error) throw error
      return
    }
  }
}

export async function deleteAdminContent(
  table: AdminContentTable,
  id: string,
): Promise<void> {
  const { error } = await supabase.from(table).delete().eq('id', id)
  if (error) {
    throw error
  }
}

export async function fetchAdminLeads() {
  const { data, error } = await supabase
    .from('project_requests')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) {
    throw error
  }
  return data
}

export async function updateAdminLead(
  id: string,
  status: ProjectRequestStatus,
  quote: string | null,
) {
  const { error } = await supabase
    .from('project_requests')
    .update({ status, quote })
    .eq('id', id)

  if (error) {
    throw error
  }
}

export async function fetchAdminLeadNotes(requestIds: string[]) {
  if (requestIds.length === 0) {
    return []
  }
  const { data, error } = await supabase
    .from('project_request_notes')
    .select('*')
    .in('request_id', requestIds)

  if (error) {
    throw error
  }
  return data
}

export async function saveAdminLeadNotes(
  requestId: string,
  adminId: string,
  notes: string,
) {
  const { error } = await supabase
    .from('project_request_notes')
    .upsert(
      { request_id: requestId, admin_id: adminId, notes: notes.trim() },
      { onConflict: 'request_id' },
    )

  if (error) {
    throw error
  }
}

export async function fetchAdminClients() {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) {
    throw error
  }
  return data
}

export async function updateAdminClientName(id: string, fullName: string) {
  const { error } = await supabase
    .from('profiles')
    .update({ full_name: fullName.trim() })
    .eq('id', id)

  if (error) {
    throw error
  }
}

export async function fetchAdminProjects() {
  const { data, error } = await supabase
    .from('projects')
    .select('*')
    .order('updated_at', { ascending: false })

  if (error) {
    throw error
  }
  return data
}

export async function createAdminProject(values: {
  client_id: string
  title: string
  description: string
}): Promise<string> {
  const { data, error } = await supabase
    .from('projects')
    .insert({
      client_id: values.client_id,
      title: values.title.trim(),
      description: values.description.trim(),
      status: 'planning',
    })
    .select('id')
    .single()

  if (error) {
    throw error
  }
  return data.id
}

export async function updateAdminProjectStatus(id: string, status: ProjectStatus) {
  const { error } = await supabase.from('projects').update({ status }).eq('id', id)
  if (error) {
    throw error
  }
}

export async function updateAdminProjectDetails(values: {
  id: string
  title: string
  description: string
}) {
  const { error } = await supabase
    .from('projects')
    .update({
      title: values.title.trim(),
      description: values.description.trim(),
    })
    .eq('id', values.id)
  if (error) {
    throw error
  }
}

export async function createAdminMilestone(values: {
  project_id: string
  title: string
  description: string
  due_at: string | null
  sort_order: number
}) {
  const { error } = await supabase.from('project_milestones').insert(values)
  if (error) {
    throw error
  }
}

export async function updateAdminMilestone(
  id: string,
  completed: boolean,
) {
  const { error } = await supabase
    .from('project_milestones')
    .update({ completed_at: completed ? new Date().toISOString() : null })
    .eq('id', id)
  if (error) {
    throw error
  }
}

export async function fetchAdminProjectMessages(projectId: string) {
  const { data, error } = await supabase
    .from('messages')
    .select('*')
    .eq('project_id', projectId)
    .order('created_at', { ascending: true })

  if (error) {
    throw error
  }
  return data
}

export async function sendAdminMessage(
  projectId: string,
  senderId: string,
  body: string,
) {
  const { error } = await supabase.from('messages').insert({
    project_id: projectId,
    sender_id: senderId,
    body: body.trim(),
  })
  if (error) {
    throw error
  }
}

export async function createAdminNotification(values: {
  user_id: string
  title: string
  body: string
  link: string
}) {
  const { error } = await supabase.rpc('admin_create_client_notification', {
    _recipient_id: values.user_id,
    _title: values.title.trim(),
    _body: values.body.trim(),
    _link: values.link,
  })
  if (error) {
    throw error
  }
}

export async function fetchAdminSettings() {
  const { data, error } = await supabase
    .from('site_settings')
    .select('*')
    .order('key', { ascending: true })

  if (error) {
    throw error
  }
  return data
}

export async function saveAdminSetting(key: string, value: Json) {
  const { error } = await supabase
    .from('site_settings')
    .upsert({ key: key.trim(), value })

  if (error) {
    throw error
  }
}

export async function deleteAdminSetting(key: string) {
  const { error } = await supabase.from('site_settings').delete().eq('key', key)
  if (error) {
    throw error
  }
}

export async function fetchAdminOverviewCounts() {
  const [leads, clients, projects, messages] = await Promise.all([
    supabase.from('project_requests').select('id', { count: 'exact', head: true }),
    supabase.from('profiles').select('id', { count: 'exact', head: true }),
    supabase.from('projects').select('id', { count: 'exact', head: true }),
    supabase.from('messages').select('id', { count: 'exact', head: true }),
  ])
  const resultErrors = [leads.error, clients.error, projects.error, messages.error]
  const firstError = resultErrors.find((error) => error !== null)
  if (firstError) {
    throw firstError
  }
  return {
    leads: leads.count ?? 0,
    clients: clients.count ?? 0,
    projects: projects.count ?? 0,
    messages: messages.count ?? 0,
  }
}
