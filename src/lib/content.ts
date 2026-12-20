import { useQuery } from '@tanstack/react-query'

import { fallbackPublicContent } from '@/data/fallback/public-content'
import { supabase } from '@/lib/supabase/client'

export const contentTables = [
  'services',
  'portfolio_items',
  'testimonials',
  'blog_posts',
] as const

export type ContentTable = (typeof contentTables)[number]
export const PUBLIC_CONTENT_FALLBACK_EVENT = 'arcorbit:public-content-fallback'

function notifyLocalFallback(): void {
  window.dispatchEvent(new Event(PUBLIC_CONTENT_FALLBACK_EVENT))
}

export interface ContentEntry {
  id: string
  title_ar: string
  title_en: string
  description_ar: string
  description_en: string
  slug: string
  is_published: boolean
  sort_order: number
  created_at: string
  updated_at: string
  features_ar?: string[]
  features_en?: string[]
  technologies_ar?: string[]
  technologies_en?: string[]
  timeline_ar?: string
  timeline_en?: string
  image_url?: string | null
  project_url?: string | null
  category_ar?: string | null
  category_en?: string | null
  is_real_client_work?: boolean
  client_name_ar?: string
  client_name_en?: string
  role_ar?: string
  role_en?: string
  content_ar?: string
  content_en?: string
  excerpt_ar?: string
  excerpt_en?: string
  published_at?: string | null
  reading_time?: number
  category?: string
  cover_seed?: string
  author?: string
}

async function fetchContent(table: ContentTable): Promise<ContentEntry[]> {
  try {
    const { data, error } = await supabase
      .from(table)
      .select('*')
      .eq('is_published', true)
      .order('sort_order', { ascending: true })
      .returns<ContentEntry[]>()

    if (error) {
      console.error(`Public ${table} query failed; using local fallback data.`, error)
      notifyLocalFallback()
      return fallbackPublicContent[table]
    }

    if (data.length > 0) return data
    notifyLocalFallback()
    return fallbackPublicContent[table]
  } catch (error) {
    console.error(`Public ${table} query failed; using local fallback data.`, error)
    notifyLocalFallback()
    return fallbackPublicContent[table]
  }
}

export function usePublishedContent(table: ContentTable) {
  return useQuery({
    queryKey: ['published-content', table],
    queryFn: () => fetchContent(table),
    initialData: fallbackPublicContent[table],
  })
}
