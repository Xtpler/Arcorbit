const configuredSiteUrl = import.meta.env.VITE_SITE_URL?.trim()
const siteUrl = configuredSiteUrl || 'https://arcorbit.dev'

export const SITE_URL = new URL(siteUrl).origin

export const LEGAL_LAST_UPDATED = '2026-05-18'
export const TERMS_VERSION = '2026-05-18'
