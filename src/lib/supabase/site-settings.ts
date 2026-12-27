import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase/client'

export const CONTACT_EMAIL_FALLBACK = 'hello@arcorbit.dev'

export const SOCIAL_KEYS = ['instagram', 'linkedin', 'whatsapp', 'telegram'] as const

export type SocialKey = (typeof SOCIAL_KEYS)[number]

export interface SocialLinkValue {
  url: string
  enabled: boolean
}

export type SocialLinks = Record<SocialKey, SocialLinkValue>

export interface SiteContactSettings {
  email: string
  phone: string
  socialLinks: SocialLinks
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isValidHttpsUrl(value: string): boolean {
  try {
    return new URL(value).protocol === 'https:'
  } catch {
    return false
  }
}

function normalizeSocialValue(value: unknown): SocialLinkValue {
  // Legacy rows stored each network as a plain URL string.
  if (typeof value === 'string') {
    return { url: value.trim(), enabled: true }
  }
  if (isRecord(value)) {
    return {
      url: typeof value.url === 'string' ? value.url.trim() : '',
      enabled: value.enabled === true,
    }
  }
  return { url: '', enabled: false }
}

export function normalizeSocialLinks(value: unknown): SocialLinks {
  const record = isRecord(value) ? value : {}
  const links = {} as SocialLinks
  for (const key of SOCIAL_KEYS) {
    links[key] = normalizeSocialValue(record[key])
  }
  return links
}

function isPlaceholderSocialUrl(value: string): boolean {
  try {
    const url = new URL(value)
    const host = url.hostname.toLowerCase().replace(/^www\./, '')
    return (host === 'linkedin.com' || host === 'instagram.com') &&
      url.pathname.replace(/\/+$/, '') === ''
  } catch {
    return true
  }
}

export function getEnabledSocialUrl(link: SocialLinkValue | undefined): string {
  if (link?.enabled !== true) return ''
  const url = link.url.trim()
  return url && isValidHttpsUrl(url) && !isPlaceholderSocialUrl(url) ? url : ''
}

function emptySocialLinks(): SocialLinks {
  return normalizeSocialLinks(undefined)
}

function applyLegacyContactField(
  socialLinks: SocialLinks,
  rawSocial: Record<string, unknown>,
  contact: Record<string, unknown>,
  key: 'whatsapp' | 'telegram',
) {
  if (key in rawSocial) return
  const raw = contact[key]
  const legacy = typeof raw === 'string' ? raw.trim() : ''
  if (legacy) socialLinks[key] = { url: legacy, enabled: true }
}

export function useSiteContactSettings() {
  return useQuery({
    queryKey: ['site-settings-contact'],
    queryFn: async (): Promise<SiteContactSettings> => {
      const { data, error } = await supabase.from('site_settings').select('key,value')
      if (error || !data) {
        return { email: CONTACT_EMAIL_FALLBACK, phone: '', socialLinks: emptySocialLinks() }
      }
      const map = Object.fromEntries(data.map((row) => [row.key, row.value]))
      const contact = isRecord(map.contact) ? map.contact : {}
      const rawSocial = isRecord(map.social_links) ? map.social_links : {}
      const socialLinks = normalizeSocialLinks(rawSocial)
      applyLegacyContactField(socialLinks, rawSocial, contact, 'whatsapp')
      applyLegacyContactField(socialLinks, rawSocial, contact, 'telegram')

      const email = typeof contact.email === 'string' ? contact.email.trim() : ''
      const phone = typeof contact.phone === 'string' ? contact.phone.trim() : ''

      return {
        email: email || CONTACT_EMAIL_FALLBACK,
        phone,
        socialLinks,
      }
    },
    staleTime: 60_000,
  })
}
