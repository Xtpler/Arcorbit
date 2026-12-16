const configuredSiteUrl = import.meta.env.VITE_SITE_URL?.trim()
const siteUrl = configuredSiteUrl || 'https://quantumgate.dev'

export const SITE_URL = new URL(siteUrl).origin
