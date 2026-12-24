import { supabase } from '@/lib/supabase/client'
import type { ContentEntry } from '@/lib/content'
import type {
  AuditLogRow,
  ClientNoteRow,
  ContactMessageRow,
  ErrorLogRow,
  Json,
  NotificationDeliveryRow,
  NotificationPreferenceRow,
  NotificationRow,
  ProfileRow,
  ProjectRequestRow,
  ProjectRequestStatus,
  ProjectRow,
  ProjectStatus,
  RequestNoteRow,
  RequestQuoteRow,
  RequestStatusHistoryRow,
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
  is_verified_real: boolean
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
  is_verified_real?: boolean
}

export interface AdminHealth {
  databaseReachable: boolean
  turnstileConfigured: boolean
  geminiConfigured: boolean
  geminiModel: string
  telegramConfigured: boolean
  webhookConfigured: boolean
  emailConfigured: boolean
  lastNotifySuccessAt: string | null
  lastNotifyFailureAt: string | null
  checkedAt: string
}

export interface AdminSearchResults {
  requests: Array<Pick<ProjectRequestRow, 'id' | 'name' | 'service' | 'status' | 'email'>>
  clients: Array<Pick<ProfileRow, 'id' | 'full_name' | 'email'>>
  posts: Array<{ id: string; title_en: string; title_ar: string; slug: string }>
  projects: Array<Pick<ProjectRow, 'id' | 'title' | 'status'>>
}

export interface AdminNavCounts {
  newRequests: number
  unreadNotifications: number
  unhandledContact: number
  unreadMessages: number
  unresolvedErrors: number
  failedDeliveries: number
}

export interface AdminOverviewData {
  requests: ProjectRequestRow[]
  projects: ProjectRow[]
  unreadMessagesCount: number
  unreadMessagesRecent: number
  contactMessages: ContactMessageRow[]
  errorsLast24h: number
  failedDeliveriesLast24h: number
  notifications: NotificationRow[]
  auditLog: AuditLogRow[]
  clientsCount: number
}

export interface TestNotificationResult {
  channels: Record<'in_app' | 'telegram' | 'webhook' | 'email', {
    status: 'sent' | 'failed' | 'skipped'
    reason?: string
  }>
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
    sort_order: Number.isFinite(value.sort_order) ? Math.trunc(value.sort_order) : 0,
  }
}

export async function fetchAdminContent(table: AdminContentTable): Promise<AdminContentEntry[]> {
  const { data, error } = await supabase
    .from(table)
    .select('*')
    .order('sort_order', { ascending: true })
    .returns<AdminContentEntry[]>()

  if (error) throw error
  return data
}

export async function saveAdminContent(table: AdminContentTable, value: AdminContentValues): Promise<void> {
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
        image_url: value.image_url.trim() || null,
        published_at: isPublished ? value.published_at ?? new Date().toISOString() : null,
      })
      if (error) throw error
      return
    }
    case 'testimonials': {
      if (
        isPublished &&
        (!value.client_name_ar.trim() ||
          !value.client_name_en.trim() ||
          !value.is_verified_real)
      ) {
        throw new Error('testimonial_confirmation_required')
      }
      const { error } = await supabase.from('testimonials').upsert({
        ...base,
        client_name_ar: value.client_name_ar.trim(),
        client_name_en: value.client_name_en.trim(),
        role_ar: value.role_ar.trim(),
        role_en: value.role_en.trim(),
        is_verified_real: value.is_verified_real,
      })
      if (error) throw error
      return
    }
  }
}

export async function deleteAdminContent(table: AdminContentTable, id: string): Promise<void> {
  const { error } = await supabase.from(table).delete().eq('id', id)
  if (error) throw error
}

export async function fetchAdminLeads(): Promise<ProjectRequestRow[]> {
  const { data, error } = await supabase
    .from('project_requests')
    .select('*')
    .order('created_at', { ascending: false })
    .returns<ProjectRequestRow[]>()

  if (error) throw error
  return data
}

export async function updateAdminLead(id: string, status: ProjectRequestStatus, quote: string | null) {
  const { error } = await supabase.from('project_requests').update({ status, quote }).eq('id', id)
  if (error) throw error
}

export async function updateAdminLeadStatus(id: string, status: ProjectRequestStatus) {
  const { error } = await supabase.from('project_requests').update({ status }).eq('id', id)
  if (error) throw error
}

export async function fetchAdminRequestNotes(): Promise<RequestNoteRow[]> {
  const { data, error } = await supabase
    .from('request_notes')
    .select('*')
    .order('created_at', { ascending: false })
    .returns<RequestNoteRow[]>()
  if (error) throw error
  return data
}

export async function createAdminRequestNote(requestId: string, authorId: string, body: string) {
  const { error } = await supabase.from('request_notes').insert({
    request_id: requestId,
    author_id: authorId,
    body: body.trim(),
  })
  if (error) throw error
}

export async function fetchAdminRequestQuotes(): Promise<RequestQuoteRow[]> {
  const { data, error } = await supabase
    .from('request_quotes')
    .select('*')
    .returns<RequestQuoteRow[]>()
  if (error) throw error
  return data
}

export async function saveAdminRequestQuote(values: {
  requestId: string
  quoteText: string
  amount: number | null
  currency: string
  sentAt: string | null
  updatedBy: string
}) {
  const { error } = await supabase.from('request_quotes').upsert({
    request_id: values.requestId,
    quote_text: values.quoteText.trim(),
    amount: values.amount,
    currency: values.currency,
    sent_at: values.sentAt,
    updated_by: values.updatedBy,
  })
  if (error) throw error
}

export async function fetchAdminRequestStatusHistory(): Promise<RequestStatusHistoryRow[]> {
  const { data, error } = await supabase
    .from('request_status_history')
    .select('*')
    .order('created_at', { ascending: false })
    .returns<RequestStatusHistoryRow[]>()
  if (error) throw error
  return data
}

export async function convertAdminRequestToProject(values: {
  requestId: string
  clientId: string
  title: string
  description: string
  actorId: string
}): Promise<string> {
  const projectId = await createAdminProject({
    client_id: values.clientId,
    title: values.title,
    description: values.description,
    progress: 0,
  })
  const { error: linkError } = await supabase
    .from('project_requests')
    .update({ converted_project_id: projectId, status: 'in_progress' })
    .eq('id', values.requestId)
  if (linkError) throw linkError
  try {
    await createAdminNotification({
      user_id: values.clientId,
      title: 'Your project space is ready',
      body: `Project “${values.title.trim()}” was created from your request. Open your portal to follow progress.`,
      link: `/portal/projects/${projectId}`,
    })
  } catch (error) {
    console.warn('Project was created, but the client notification could not be sent.', error)
  }
  void values.actorId
  return projectId
}

export async function fetchAdminClients(): Promise<ProfileRow[]> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .order('created_at', { ascending: false })
    .returns<ProfileRow[]>()
  if (error) throw error
  return data
}

export async function updateAdminClientName(id: string, fullName: string) {
  const { error } = await supabase.from('profiles').update({ full_name: fullName.trim() }).eq('id', id)
  if (error) throw error
}

export async function fetchAdminClientNotes(): Promise<ClientNoteRow[]> {
  const { data, error } = await supabase
    .from('client_notes')
    .select('*')
    .order('created_at', { ascending: false })
    .returns<ClientNoteRow[]>()
  if (error) throw error
  return data
}

export async function createAdminClientNote(clientId: string, authorId: string, body: string) {
  const { error } = await supabase.from('client_notes').insert({
    client_id: clientId,
    author_id: authorId,
    body: body.trim(),
  })
  if (error) throw error
}

export async function fetchAdminProjects(): Promise<ProjectRow[]> {
  const { data, error } = await supabase
    .from('projects')
    .select('*')
    .order('updated_at', { ascending: false })
    .returns<ProjectRow[]>()
  if (error) throw error
  return data
}

export async function createAdminProject(values: {
  client_id: string
  title: string
  description: string
  progress?: number
}): Promise<string> {
  const { data, error } = await supabase
    .from('projects')
    .insert({
      client_id: values.client_id,
      title: values.title.trim(),
      description: values.description.trim(),
      status: 'planning',
      progress: Math.min(100, Math.max(0, values.progress ?? 0)),
    })
    .select('id')
    .single()
  if (error) throw error
  return data.id
}

export async function updateAdminProjectStatus(id: string, status: ProjectStatus) {
  const { error } = await supabase.from('projects').update({ status }).eq('id', id)
  if (error) throw error
}

export async function updateAdminProjectDetails(values: {
  id: string
  title: string
  description: string
  progress: number
}) {
  const { error } = await supabase
    .from('projects')
    .update({
      title: values.title.trim(),
      description: values.description.trim(),
      progress: Math.min(100, Math.max(0, Math.round(values.progress))),
    })
    .eq('id', values.id)
  if (error) throw error
}

export async function createAdminMilestone(values: {
  project_id: string
  title: string
  description: string
  due_at: string | null
  sort_order: number
}) {
  const { error } = await supabase.from('project_milestones').insert(values)
  if (error) throw error
}

export async function updateAdminMilestone(id: string, completed: boolean) {
  const { error } = await supabase
    .from('project_milestones')
    .update({ completed_at: completed ? new Date().toISOString() : null })
    .eq('id', id)
  if (error) throw error
}

export async function fetchAdminMessages() {
  const { data, error } = await supabase
    .from('messages')
    .select('*')
    .order('created_at', { ascending: true })
  if (error) throw error
  return data
}

export async function fetchAdminProjectMessages(projectId: string) {
  const { data, error } = await supabase
    .from('messages')
    .select('*')
    .eq('project_id', projectId)
    .order('created_at', { ascending: true })
  if (error) throw error
  return data
}

export async function markAdminMessagesRead(projectId: string, userId: string) {
  const { error } = await supabase
    .from('messages')
    .update({ admin_read_at: new Date().toISOString() })
    .eq('project_id', projectId)
    .is('admin_read_at', null)
    .neq('sender_id', userId)
  if (error) throw error
}

export async function sendAdminMessage(projectId: string, senderId: string, body: string) {
  const { error } = await supabase.from('messages').insert({
    project_id: projectId,
    sender_id: senderId,
    body: body.trim(),
  })
  if (error) throw error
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
  if (error) throw error
}

export async function fetchAdminContactMessages(): Promise<ContactMessageRow[]> {
  const { data, error } = await supabase
    .from('contact_messages')
    .select('*')
    .order('created_at', { ascending: false })
    .returns<ContactMessageRow[]>()
  if (error) throw error
  return data
}

export async function updateAdminContactMessage(
  id: string,
  patch: Partial<Pick<ContactMessageRow, 'spam' | 'handled_at' | 'handled_by'>>,
) {
  const { error } = await supabase.from('contact_messages').update(patch).eq('id', id)
  if (error) throw error
}

export async function fetchAdminErrorLogs(): Promise<ErrorLogRow[]> {
  const { data, error } = await supabase
    .from('error_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(1000)
    .returns<ErrorLogRow[]>()
  if (error) throw error
  return data
}

export async function setAdminErrorGroupResolved(
  route: string,
  message: string,
  resolved: boolean,
) {
  const { error } = await supabase
    .from('error_logs')
    .update({ resolved })
    .eq('route', route)
    .eq('message', message)
  if (error) throw error
}

export async function fetchAdminSettings() {
  const { data, error } = await supabase
    .from('site_settings')
    .select('*')
    .order('key', { ascending: true })
  if (error) throw error
  return data
}

export async function saveAdminSetting(key: string, value: Json) {
  const { error } = await supabase.from('site_settings').upsert({ key: key.trim(), value })
  if (error) throw error
}

export async function deleteAdminSetting(key: string) {
  const { error } = await supabase.from('site_settings').delete().eq('key', key)
  if (error) throw error
}

export async function fetchNotificationPreferences(
  userId: string,
): Promise<NotificationPreferenceRow | null> {
  const { data, error } = await supabase
    .from('notification_preferences')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle()
  if (error) throw error
  return data
}

export async function saveNotificationPreferences(
  userId: string,
  patch: Partial<Pick<
    NotificationPreferenceRow,
    'sound_enabled' | 'browser_enabled' | 'in_app' | 'telegram' | 'webhook' | 'email'
  >>,
) {
  const { error } = await supabase
    .from('notification_preferences')
    .upsert({ user_id: userId, ...patch })
  if (error) throw error
}

export async function fetchNotificationDeliveries(
  limit = 20,
): Promise<NotificationDeliveryRow[]> {
  const { data, error } = await supabase
    .from('notification_deliveries')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit)
    .returns<NotificationDeliveryRow[]>()
  if (error) throw error
  return data
}

export async function invokeAdminHealth(): Promise<AdminHealth> {
  const { data, error } = await supabase.functions.invoke<AdminHealth>('admin-health', {
    method: 'POST',
  })
  if (error) throw error
  if (!data) throw new Error('Health check returned no data.')
  return data
}

export async function sendTestNotification(): Promise<TestNotificationResult> {
  const { data, error } = await supabase.functions.invoke<TestNotificationResult>(
    'admin-test-notification',
    { method: 'POST' },
  )
  if (error) throw error
  if (!data) throw new Error('Test notification returned no data.')
  return data
}

export async function fetchAdminSearch(term: string): Promise<AdminSearchResults> {
  const q = term.replace(/[,()"'\\]/g, ' ').trim().slice(0, 60)
  if (!q) return { requests: [], clients: [], posts: [], projects: [] }
  const like = `%${q}%`
  const [requests, clients, posts, projects] = await Promise.all([
    supabase
      .from('project_requests')
      .select('id, name, service, status, email')
      .or(`name.ilike.${like},email.ilike.${like},idea.ilike.${like}`)
      .order('created_at', { ascending: false })
      .limit(5),
    supabase
      .from('profiles')
      .select('id, full_name, email')
      .or(`full_name.ilike.${like},email.ilike.${like}`)
      .order('created_at', { ascending: false })
      .limit(5),
    supabase
      .from('blog_posts')
      .select('id, title_en, title_ar, slug')
      .or(`title_en.ilike.${like},title_ar.ilike.${like},slug.ilike.${like}`)
      .limit(5),
    supabase
      .from('projects')
      .select('id, title, status')
      .ilike('title', like)
      .limit(5),
  ])
  const firstError = [requests.error, clients.error, posts.error, projects.error].find(Boolean)
  if (firstError) throw firstError
  return {
    requests: (requests.data ?? []) as AdminSearchResults['requests'],
    clients: (clients.data ?? []) as AdminSearchResults['clients'],
    posts: (posts.data ?? []) as AdminSearchResults['posts'],
    projects: (projects.data ?? []) as AdminSearchResults['projects'],
  }
}

export async function fetchAdminNavCounts(userId: string): Promise<AdminNavCounts> {
  const [
    newRequests,
    unreadNotifications,
    unhandledContact,
    unreadMessages,
    unresolvedErrors,
    failedDeliveries,
  ] = await Promise.all([
    supabase.from('project_requests').select('id', { count: 'exact', head: true }).eq('status', 'new'),
    supabase
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .eq('recipient_id', userId)
      .is('read_at', null),
    supabase
      .from('contact_messages')
      .select('id', { count: 'exact', head: true })
      .is('handled_at', null)
      .eq('spam', false),
    supabase
      .from('messages')
      .select('id', { count: 'exact', head: true })
      .is('admin_read_at', null)
      .neq('sender_id', userId),
    supabase.from('error_logs').select('id', { count: 'exact', head: true }).eq('resolved', false),
    supabase
      .from('notification_deliveries')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'failed'),
  ])
  return {
    newRequests: newRequests.count ?? 0,
    unreadNotifications: unreadNotifications.count ?? 0,
    unhandledContact: unhandledContact.count ?? 0,
    unreadMessages: unreadMessages.count ?? 0,
    unresolvedErrors: unresolvedErrors.count ?? 0,
    failedDeliveries: failedDeliveries.count ?? 0,
  }
}

export async function fetchAdminOverview(userId: string): Promise<AdminOverviewData> {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
  const [
    requestsResult,
    projectsResult,
    messagesResult,
    contactResult,
    errorsResult,
    deliveriesResult,
    notificationsResult,
    auditResult,
    clientsResult,
  ] = await Promise.all([
    supabase.from('project_requests').select('*').order('created_at', { ascending: false }),
    supabase.from('projects').select('*').order('updated_at', { ascending: false }),
    supabase
      .from('messages')
      .select('id, sender_id, admin_read_at, created_at')
      .is('admin_read_at', null)
      .neq('sender_id', userId),
    supabase
      .from('contact_messages')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(200),
    supabase
      .from('error_logs')
      .select('id', { count: 'exact', head: true })
      .gte('created_at', since),
    supabase
      .from('notification_deliveries')
      .select('id', { count: 'exact', head: true })
      .gte('created_at', since)
      .eq('status', 'failed'),
    supabase
      .from('notifications')
      .select('*')
      .eq('recipient_id', userId)
      .order('created_at', { ascending: false })
      .limit(10),
    supabase.from('audit_log').select('*').order('changed_at', { ascending: false }).limit(10),
    supabase.from('profiles').select('id', { count: 'exact', head: true }),
  ])
  const firstError = [
    requestsResult.error,
    projectsResult.error,
    messagesResult.error,
    contactResult.error,
    errorsResult.error,
    deliveriesResult.error,
    notificationsResult.error,
    auditResult.error,
    clientsResult.error,
  ].find(Boolean)
  if (firstError) throw firstError
  const unreadMessages = (messagesResult.data ?? []) as Array<{
    id: string
    sender_id: string
    admin_read_at: string | null
    created_at: string
  }>
  return {
    requests: (requestsResult.data ?? []) as ProjectRequestRow[],
    projects: (projectsResult.data ?? []) as ProjectRow[],
    unreadMessagesCount: unreadMessages.length,
    unreadMessagesRecent: unreadMessages.filter((item) => item.created_at >= since).length,
    contactMessages: (contactResult.data ?? []) as ContactMessageRow[],
    errorsLast24h: errorsResult.count ?? 0,
    failedDeliveriesLast24h: deliveriesResult.count ?? 0,
    notifications: (notificationsResult.data ?? []) as NotificationRow[],
    auditLog: (auditResult.data ?? []) as AuditLogRow[],
    clientsCount: clientsResult.count ?? 0,
  }
}
