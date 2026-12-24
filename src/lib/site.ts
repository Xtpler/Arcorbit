import { LEGAL_LAST_UPDATED } from './legal-documents'

const configuredSiteUrl = import.meta.env.VITE_SITE_URL?.trim()
const siteUrl = configuredSiteUrl || 'https://arcorbit.dev'

export const SITE_URL = new URL(siteUrl).origin

export { LEGAL_LAST_UPDATED }
export const TERMS_VERSION = LEGAL_LAST_UPDATED
