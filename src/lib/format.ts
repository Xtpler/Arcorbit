// Western digits (0-9) are used across both Arabic and English interfaces.
function westernLocale(locale?: string): string {
  return locale?.startsWith('ar') ? 'ar-u-nu-latn' : 'en-GB'
}

export function formatDate(
  value: string | number | Date,
  locale?: string,
  options: Intl.DateTimeFormatOptions = { dateStyle: 'medium', timeStyle: 'short' },
): string {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat(westernLocale(locale), options).format(date)
}

export function formatShortDate(value: string | number | Date, locale?: string): string {
  return formatDate(value, locale, { dateStyle: 'medium' })
}

export function formatUtcDate(value: string | number | Date, locale?: string): string {
  return formatDate(value, locale, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  })
}

export function toWesternDigits(value: string | number): string {
  return String(value).replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
}
