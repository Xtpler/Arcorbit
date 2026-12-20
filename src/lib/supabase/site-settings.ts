import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase/client'

export interface SiteContactSettings {
  email: string
  phone: string
  whatsapp: string
  telegram: string
  instagram: string
  linkedin: string
}

const defaults: SiteContactSettings = { email: '', phone: '', whatsapp: '', telegram: '', instagram: '', linkedin: '' }

export function useSiteContactSettings() {
  return useQuery({
    queryKey: ['site-settings-contact'],
    queryFn: async (): Promise<SiteContactSettings> => {
      const { data, error } = await supabase.from('site_settings').select('key,value')
      if (error || !data) return defaults
      const map = Object.fromEntries(data.map((row: any) => [row.key, row.value]))
      const contact = (map.contact ?? {}) as Record<string, string>
      const social = (map.social_links ?? {}) as Record<string, string>
      return {
        email: String(contact.email ?? ''),
        phone: String(contact.phone ?? ''),
        whatsapp: String(contact.whatsapp ?? social.whatsapp ?? ''),
        telegram: String(contact.telegram ?? social.telegram ?? ''),
        instagram: String(social.instagram ?? ''),
        linkedin: String(social.linkedin ?? ''),
      }
    },
    staleTime: 60_000,
  })
}
