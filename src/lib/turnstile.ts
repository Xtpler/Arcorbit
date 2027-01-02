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

/** Exactly one displayed message per environment: dev hostname fix, prod friendly retry. */
export function turnstileErrorMessage(
  _reason: TurnstileErrorReason,
  t: (key: string) => string,
): string {
  return isLocalDev() ? t('security.turnstileMissingDev') : t('security.turnstileFriendly')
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
