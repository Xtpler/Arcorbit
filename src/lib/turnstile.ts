export type TurnstileErrorReason =
  | 'missing'
  | 'invalid-key'
  | 'domain'
  | 'load'
  | 'challenge'

const SITE_KEY_PATTERN = /^0x[A-Za-z0-9_-]{20,}$/

export const isLocalDev = (): boolean =>
  import.meta.env.DEV &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')

/** One source of truth for every Turnstile message across the app. */
export function turnstileErrorMessage(
  reason: TurnstileErrorReason,
  t: (key: string) => string,
): string {
  if (!isLocalDev()) return t('security.turnstileFriendly')
  switch (reason) {
    case 'missing':
    case 'invalid-key':
      return t('security.turnstileInvalidKeyDev')
    case 'domain':
      return t('security.turnstileMissingDev')
    case 'load':
      return t('security.turnstileLoadDev')
    default:
      return t('security.turnstileUnavailable')
  }
}

export function classifyTurnstileError(
  siteKey: string | undefined,
  loadFailed: boolean,
): TurnstileErrorReason {
  if (loadFailed) return 'load'
  if (!siteKey) return 'missing'
  if (!SITE_KEY_PATTERN.test(siteKey)) return 'invalid-key'
  return isLocalDev() ? 'domain' : 'challenge'
}
