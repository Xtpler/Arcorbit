import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase/client'

export const CONTACT_EMAIL_FALLBACK = 'contact@arcorbit.dev'

export type SocialKey = 'instagram' | 'linkedin' | 'whatsapp' | 'telegram'

export const SOCIAL_KEYS: SocialKey[] = ['instagram', 'linkedin', 'whatsapp', 'telegram']

export interface SocialLinkValue {
  url: string
  enabled: boolean
}

export type SocialLinks = Record<SocialKey, SocialLinkValue>

export interface SiteContactSettings {
  email: string
  phone: string
  whatsapp: string
  telegram: string
  instagram: string
  linkedin: string
  socialLinks: SocialLinks
}

const emptySocial: SocialLinks = {
  instagram: { url: '', enabled: false },
  linkedin: { url: '', enabled: false },
  whatsapp: { url: '', enabled: false },
  telegram: { url: '', enabled: false },
}

const defaults: SiteContactSettings = {
  email: CONTACT_EMAIL_FALLBACK,
  phone: '',
  whatsapp: '',
  telegram: '',
  instagram: '',
  linkedin: '',
  socialLinks: emptySocial,
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isValidHttpsUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'https:'
  } catch {
    return false
  }
}

function normalizeSocialValue(value: unknown): SocialLinkValue {
  if (typeof value === 'string') {
    const url = value.trim()
    return { url, enabled: url.length > 0 }
  }
  if (isRecord(value)) {
    const url = typeof value.url === 'string' ? value.url.trim() : ''
    const enabled = typeof value.enabled === 'boolean' ? value.enabled : url.length > 0
    return { url, enabled }
  }
  return { url: '', enabled: false }
}

export function normalizeSocialLinks(value: unknown): SocialLinks {
  const record = isRecord(value) ? value : {}
  return {
    instagram: normalizeSocialValue(record.instagram),
    linkedin: normalizeSocialValue(record.linkedin),
    whatsapp: normalizeSocialValue(record.whatsapp),
    telegram: normalizeSocialValue(record.telegram),
  }
}

export function getEnabledSocialUrl(link: SocialLinkValue | undefined): string {
  if (!link?.enabled) return ''
  const url = link.url.trim()
  return isValidHttpsUrl(url) ? url : ''
}

function normalizeWhatsApp(value: string): string {
  const v = value.trim()
  if (!v) return ''
  if (v.startsWith('https://') || v.startsWith('http://')) return v
  const digits = v.replace(/[^\d+]/g, '')
  return digits ? `https://wa.me/${digits.replace(/^\+/, '')}` : ''
}

function normalizeTelegram(value: string): string {
  const v = value.trim()
  if (!v) return ''
  if (v.startsWith('https://') || v.startsWith('http://')) return v
  const handle = v.replace(/^@/, '').trim()
  return handle ? `https://t.me/${handle}` : ''
}

export function resolveSocialHref(key: SocialKey, rawUrl: string): string {
  if (key === 'whatsapp') return normalizeWhatsApp(rawUrl)
  if (key === 'telegram') return normalizeTelegram(rawUrl)
  return rawUrl.trim()
}

export function useSiteContactSettings() {
  return useQuery({
    queryKey: ['site-settings-contact'],
    queryFn: async (): Promise<SiteContactSettings> => {
      const { data, error } = await supabase.from('site_settings').select('key,value')
      if (error || !data) return defaults
      const map = Object.fromEntries(data.map((row: any) => [row.key, row.value]))
      const contact = isRecord(map.contact) ? (map.contact as Record<string, unknown>) : {}
      const socialLinks = normalizeSocialLinks(map.social_links)

      const email = typeof contact.email === 'string' ? contact.email.trim() : ''
      const phone = typeof contact.phone === 'string' ? contact.phone.trim() : ''

      // Backward compat: top-level contact.whatsapp/telegram still read as fallback when social_links missing.
      const legacyWhatsapp = typeof contact.whatsapp === 'string' ? contact.whatsapp.trim() : ''
      const legacyTelegram = typeof contact.telegram === 'string' ? contact.telegram.trim() : ''
      const whatsapp = socialLinks.whatsapp.url || legacyWhatsapp
      const telegram = socialLinks.telegram.url || legacyTelegram
      const instagram = socialLinks.instagram.url
      const linkedin = socialLinks.linkedin.url

      return {
        email: email || CONTACT_EMAIL_FALLBACK,
        phone,
        whatsapp,
        telegram,
        instagram,
        linkedin,
        socialLinks,
      }
    },
    staleTime: 60_000,
  })
}
