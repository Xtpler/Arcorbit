import legalDocuments from './legal-documents.json'

export type LegalDocument = keyof typeof legalDocuments.documents

export const LEGAL_LAST_UPDATED = legalDocuments.lastUpdated

export const LEGAL_SECTION_KEYS = legalDocuments.documents as Record<
  LegalDocument,
  readonly string[]
>
