import { FunctionsFetchError, FunctionsHttpError, FunctionsRelayError } from '@supabase/supabase-js'

export type FunctionErrorCode =
  | 'invalid_input'
  | 'turnstile_failed'
  | 'rate_limited'
  | 'unavailable'
  | 'unauthorized'
  | 'origin_not_allowed'
  | 'not_found'
  | 'generation_failed'
  | 'generation_timeout'
  | 'provider_unavailable'
  | 'version_locked'
  | 'network'
  | 'unknown'

const codeToMessageKey: Record<FunctionErrorCode, string> = {
  invalid_input: 'security.invalidInput',
  turnstile_failed: 'security.turnstileFailed',
  rate_limited: 'security.rateLimited',
  unavailable: 'security.requestUnavailable',
  unauthorized: 'security.turnstileFailed',
  origin_not_allowed: 'security.originNotAllowed',
  not_found: 'security.notFound',
  generation_failed: 'security.generationFailed',
  generation_timeout: 'security.generationTimeout',
  provider_unavailable: 'security.providerUnavailable',
  version_locked: 'security.versionLocked',
  network: 'security.networkError',
  unknown: 'security.requestFailed',
}

function codeFromStatus(status: number): FunctionErrorCode {
  if (status === 429) return 'rate_limited'
  if (status === 401 || status === 403) return 'unauthorized'
  if (status === 404) return 'not_found'
  if (status === 409) return 'version_locked'
  if (status === 400 || status === 422) return 'invalid_input'
  if (status === 504) return 'generation_timeout'
  if (status >= 500) return 'unavailable'
  return 'unknown'
}

export async function getFunctionErrorCode(error: unknown): Promise<FunctionErrorCode> {
  if (error instanceof FunctionsFetchError) return 'network'
  if (error instanceof FunctionsRelayError) return 'unavailable'
  if (error instanceof FunctionsHttpError) {
    try {
      const body = await error.context.clone().json() as { code?: unknown; error?: unknown }
      const code = typeof body.code === 'string' ? body.code : ''
      if (code && code in codeToMessageKey) return code as FunctionErrorCode
      // Backward-compatible mapping from old message strings
      const message = typeof body.error === 'string' ? body.error.toLowerCase() : ''
      if (message.includes('verification')) return 'turnstile_failed'
      if (message.includes('too many')) return 'rate_limited'
      if (message.includes('origin')) return 'origin_not_allowed'
      if (message.includes('invalid') || message.includes('required') || message.includes('consent')) return 'invalid_input'
      if (message.includes('unavailable') || message.includes('could not be saved')) return 'unavailable'
    } catch {
      // fall through to status mapping
    }
    return codeFromStatus(error.context.status)
  }
  if (error instanceof TypeError) return 'network'
  return 'unknown'
}

export function messageKeyForFunctionError(code: FunctionErrorCode): string {
  return codeToMessageKey[code]
}
