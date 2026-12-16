const MIME_TYPES_BY_EXTENSION: Record<string, readonly string[]> = {
  pdf: ['application/pdf'],
  png: ['image/png'],
  jpg: ['image/jpeg'],
  jpeg: ['image/jpeg'],
  webp: ['image/webp'],
  zip: ['application/zip', 'application/x-zip-compressed'],
}

export function getAllowedUploadExtension(file: File): string | null {
  const extension = file.name.split('.').pop()?.toLowerCase() ?? ''
  return MIME_TYPES_BY_EXTENSION[extension]?.includes(file.type) ? extension : null
}

export function getSafeUploadName(file: File, extension: string): string {
  const name = file.name
    .split(/[\\/]/)
    .pop()
    ?.replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(0, 120)
  return name || `upload.${extension}`
}
