type TableDefinition<Row, Insert = Partial<Row>, Update = Partial<Row>> = {
  Row: Row
  Insert: Insert
  Update: Update
  Relationships: []
}

type Timestamps = {
  created_at: string
  updated_at: string
}

export type ProjectRequestStatus = 'new' | 'contacted' | 'in_progress' | 'closed'
export type ProjectStatus = 'planning' | 'in_progress' | 'review' | 'completed' | 'on_hold'
export type IdeaSubmissionStatus = 'new' | 'reviewed' | 'archived'
export type PreviewVersionStatus = 'pending' | 'approved' | 'rejected'

export type PreviewFile = {
  path: 'index.html' | 'styles.css' | 'app.js'
  language: 'html' | 'css' | 'js'
  content: string
}

export type PreviewDesign = {
  primary: string
  secondary: string
  accent: string
  mood: string
}

export type PreviewAnalysis = {
  language: 'ar' | 'en'
  title: string
  tagline: string
  summary: string
  pages: string[]
  design: PreviewDesign
}

type ContentFields = Timestamps & {
  id: string
  title_ar: string
  title_en: string
  description_ar: string
  description_en: string
  slug: string
  is_published: boolean
  sort_order: number
}

export type ProfileRow = Timestamps & {
  id: string
  full_name: string | null
  email: string | null
  avatar_url: string | null
}

type UserRoleRow = Timestamps & {
  id: string
  user_id: string
  role: 'admin' | 'client'
}

export type ServiceRow = ContentFields & {
  features_ar: string[]
  features_en: string[]
  technologies_ar: string[]
  technologies_en: string[]
  timeline_ar: string
  timeline_en: string
}

export type PortfolioRow = ContentFields & {
  image_url: string | null
  project_url: string | null
  category_ar: string | null
  category_en: string | null
  is_real_client_work: boolean
}

type PackageRow = ContentFields & {
  features_ar: string[]
  features_en: string[]
  price_label_ar: string
  price_label_en: string
  duration_ar: string
  duration_en: string
}

export type ProjectRequestRow = Timestamps & {
  id: string
  user_id: string | null
  name: string
  email: string | null
  phone: string | null
  whatsapp: string | null
  telegram: string | null
  service: string | null
  features: string[]
  budget: string | null
  scope: Json
  tech_choice: Json
  timeline: Json
  details: Json
  quote: string | null
  quote_amount: number | null
  quote_sent_at: string | null
  terms_version: string | null
  consent_at: string | null
  converted_project_id: string | null
  idea: string
  package: string | null
  attachment_path: string | null
  message: string | null
  status: ProjectRequestStatus
}

type ProjectRequestNoteRow = Timestamps & {
  id: string
  request_id: string
  admin_id: string
  notes: string
}

type IdeaSubmissionRow = Timestamps & {
  id: string
  user_id: string | null
  idea: string
  template: string | null
  status: IdeaSubmissionStatus
}

export type ProjectRow = Timestamps & {
  id: string
  client_id: string
  title: string
  description: string
  status: ProjectStatus
  approved_at: string | null
  approved_version_id: string | null
  progress: number
}

export type ProjectPreviewVersionRow = Timestamps & {
  id: string
  project_id: string
  user_id: string
  version_number: number
  title: string
  summary: string
  analysis: PreviewAnalysis
  files: PreviewFile[]
  change_summary: string
  instruction: string | null
  rejection_feedback: string | null
  source_version_id: string | null
  status: PreviewVersionStatus
}

type PreviewGenerationLimitRow = Timestamps & {
  user_id: string
  hour_started_at: string
  hour_count: number
  day_started_at: string
  day_count: number
  last_generation_at: string | null
}

export type PreviewRunRow = {
  id: string
  idea: string
  language: 'ar' | 'en'
  title: string
  summary: string
  analysis: PreviewAnalysis
  files: PreviewFile[]
  change_summary: string
  ip_hash: string
  created_at: string
  expires_at: string
}

export type ProjectMilestoneRow = Timestamps & {
  id: string
  project_id: string
  title: string
  description: string
  due_at: string | null
  completed_at: string | null
  sort_order: number
}

export type ProjectFileRow = Timestamps & {
  id: string
  project_id: string
  user_id: string
  storage_path: string
  file_name: string
}

export type MessageRow = Timestamps & {
  id: string
  project_id: string
  sender_id: string
  body: string
  admin_read_at: string | null
}

export type TestimonialRow = ContentFields & {
  client_name_ar: string
  client_name_en: string
  role_ar: string
  role_en: string
  is_verified_real: boolean
}

export type BlogPostRow = ContentFields & {
  excerpt_ar: string
  excerpt_en: string
  content_ar: string
  content_en: string
  image_url: string | null
  published_at: string | null
  reading_time: number
  category: string
  cover_seed: string
  author: string
}

export type SiteSettingRow = Timestamps & {
  key: string
  value: Json
}

export type ContactMessageRow = Timestamps & {
  id: string
  name: string
  contact: string
  subject: string
  message: string
  spam: boolean
  handled_at: string | null
  handled_by: string | null
}

export type NotificationRow = Timestamps & {
  id: string
  user_id: string
  recipient_id: string
  type: string
  title: string
  title_ar: string
  title_en: string
  body: string
  link: string | null
  read_at: string | null
}

export type RequestNoteRow = Timestamps & {
  id: string
  request_id: string
  author_id: string | null
  body: string
}

export type RequestQuoteRow = Timestamps & {
  request_id: string
  quote_text: string
  amount: number | null
  currency: string
  sent_at: string | null
  updated_by: string | null
}

export type RequestStatusHistoryRow = {
  id: string
  request_id: string
  changed_by: string | null
  from_status: string | null
  to_status: string
  created_at: string
}

export type ClientNoteRow = Timestamps & {
  id: string
  client_id: string
  author_id: string | null
  body: string
}

export type NotificationPreferenceRow = Timestamps & {
  user_id: string
  sound_enabled: boolean
  browser_enabled: boolean
  in_app: boolean
  telegram: boolean
  webhook: boolean
  email: boolean
}

export type NotificationDeliveryRow = {
  id: string
  channel: 'in_app' | 'telegram' | 'webhook' | 'email'
  status: 'sent' | 'failed' | 'skipped'
  error_code: string | null
  context: string | null
  created_at: string
}

export type AuditLogRow = {
  id: string
  actor_id: string | null
  table_name: string
  action: 'INSERT' | 'UPDATE' | 'DELETE'
  record_id: string | null
  changed_at: string
  updated_at: string
}


export type ErrorLogRow = {
  id: string
  created_at: string
  updated_at: string
  route: string
  message: string
  ref_code: string
  user_agent: string
  resolved: boolean
}

type RequestRateLimitRow = Timestamps & {
  ip_hash: string
  window_started_at: string
  request_count: number
  day_started_at: string
  day_count: number
  last_request_at: string
}

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      profiles: TableDefinition<ProfileRow>
      user_roles: TableDefinition<UserRoleRow>
      services: TableDefinition<ServiceRow>
      portfolio_items: TableDefinition<PortfolioRow>
      packages: TableDefinition<PackageRow>
      project_requests: TableDefinition<ProjectRequestRow>
      project_request_notes: TableDefinition<ProjectRequestNoteRow>
      request_notes: TableDefinition<RequestNoteRow>
      request_quotes: TableDefinition<RequestQuoteRow>
      request_status_history: TableDefinition<RequestStatusHistoryRow>
      client_notes: TableDefinition<ClientNoteRow>
      audit_log: TableDefinition<AuditLogRow>
      idea_submissions: TableDefinition<IdeaSubmissionRow>
      contact_messages: TableDefinition<ContactMessageRow>
      projects: TableDefinition<ProjectRow>
      project_milestones: TableDefinition<ProjectMilestoneRow>
      project_files: TableDefinition<ProjectFileRow>
      project_preview_versions: TableDefinition<ProjectPreviewVersionRow>
      preview_generation_limits: TableDefinition<PreviewGenerationLimitRow>
      preview_runs: TableDefinition<PreviewRunRow>
      messages: TableDefinition<MessageRow>
      testimonials: TableDefinition<TestimonialRow>
      blog_posts: TableDefinition<BlogPostRow>
      site_settings: TableDefinition<SiteSettingRow>
      notifications: TableDefinition<NotificationRow>
      error_logs: TableDefinition<ErrorLogRow>
      project_request_rate_limits: TableDefinition<RequestRateLimitRow>
      notification_preferences: TableDefinition<NotificationPreferenceRow>
      notification_deliveries: TableDefinition<NotificationDeliveryRow>
    }
    Views: Record<string, never>
    Functions: {
      has_role: {
        Args: { _user_id: string; _role: 'admin' | 'client' }
        Returns: boolean
      }
      consume_project_request_rate_limit: {
        Args: { _ip_hash: string }
        Returns: boolean
      }
      consume_preview_generation_limit: {
        Args: {
          _user_id: string
          _hour_limit?: number
          _day_limit?: number
        }
        Returns: boolean
      }
      consume_preview_rate_limit: {
        Args: {
          _ip_hash: string
          _hour_limit?: number
          _day_limit?: number
          _global_key?: string
          _global_limit?: number
        }
        Returns: {
          allowed: boolean
          reason: string | null
          remaining: number
          hourlyRemaining: number
          dailyRemaining: number
          globalRemaining: number
        }
      }
      admin_create_client_notification: {
        Args: {
          _recipient_id: string
          _title: string
          _body: string
          _link: string
        }
        Returns: undefined
      }
    }
    Enums: {
      app_role: 'admin' | 'client'
    }
    CompositeTypes: Record<string, never>
  }
}
