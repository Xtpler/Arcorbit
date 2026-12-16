/**
 * Narrows an i18next `returnObjects` result to a safe string array.
 */
export function toTextArray(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return []
  }

  return value.filter((item): item is string => typeof item === 'string')
}
