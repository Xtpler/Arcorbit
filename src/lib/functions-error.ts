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
  | 'provider_busy'
  | 'timeout'
  | 'invalid_output'
  | 'version_locked'
  | 'network'
  | 'unknown'

const codeToMessageKey: Record<FunctionErrorCode, string> = {
  invalid_input: 'security.invalidInput',
  turnstile_failed: 'security.turnstileFailed',
  rate_limited: 'security.rateLimited',
  unavailable: 'security.requestUnavailable',
  unauthorized: 'security.unauthorized',
  origin_not_allowed: 'security.originNotAllowed',
  not_found: 'security.notFound',
  generation_failed: 'security.generationFailed',
  generation_timeout: 'security.generationTimeout',
  provider_unavailable: 'security.providerUnavailable',
  provider_busy: 'security.providerBusy',
  timeout: 'security.generationTimeout',
  invalid_output: 'security.generationFailed',
  version_locked: 'security.versionLocked',
  network: 'security.networkError',
  unknown: 'security.requestFailed',
}

function codeFromStatus(status: number): FunctionErrorCode {
  if (status === 429) return 'rate_limited'
  if (status === 401) return 'unauthorized'
  if (status === 403) return 'origin_not_allowed'
  if (status === 404) return 'not_found'
  if (status === 409) return 'version_locked'
  if (status === 400 || status === 422) return 'invalid_input'
  if (status === 504) return 'generation_timeout'
  if (status >= 500) return 'unavailable'
  return 'unknown'
}

export interface FunctionErrorInfo {
  code: FunctionErrorCode
  status: number | null
  serverCode: string | null
}

export async function getFunctionErrorInfo(error: unknown): Promise<FunctionErrorInfo> {
  if (error instanceof FunctionsFetchError) {
    return { code: 'network', status: null, serverCode: null }
  }
  if (error instanceof FunctionsRelayError) {
    return { code: 'unavailable', status: 503, serverCode: null }
  }
  if (error instanceof FunctionsHttpError) {
    const status = error.context.status
    let serverCode: string | null = null
    try {
      const body = await error.context.clone().json() as { code?: unknown; error?: unknown }
      const code = typeof body.code === 'string' ? body.code : ''
      if (code) serverCode = code
      if (code && code in codeToMessageKey) {
        return { code: code as FunctionErrorCode, status, serverCode: code }
      }
      // Backward-compatible mapping from old message strings
      const message = typeof body.error === 'string' ? body.error.toLowerCase() : ''
      if (message.includes('verification')) return { code: 'turnstile_failed', status, serverCode }
      if (message.includes('too many')) return { code: 'rate_limited', status, serverCode }
      if (message.includes('origin')) return { code: 'origin_not_allowed', status, serverCode }
      if (message.includes('invalid') || message.includes('required') || message.includes('consent')) {
        return { code: 'invalid_input', status, serverCode }
      }
      if (message.includes('unavailable') || message.includes('could not be saved')) {
        return { code: 'unavailable', status, serverCode }
      }
    } catch {
      // fall through to status mapping
    }
    return { code: codeFromStatus(status), status, serverCode }
  }
  if (error instanceof TypeError) {
    return { code: 'network', status: null, serverCode: null }
  }
  return { code: 'unknown', status: null, serverCode: null }
}

export async function getFunctionErrorCode(error: unknown): Promise<FunctionErrorCode> {
  return (await getFunctionErrorInfo(error)).code
}

export function messageKeyForFunctionError(code: FunctionErrorCode): string {
  return codeToMessageKey[code]
}
