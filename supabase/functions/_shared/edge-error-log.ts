import { createClient } from 'npm:@supabase/supabase-js@2'

function sanitizeLogValue(value: string, maxLength: number): string {
  return Array.from(value)
    .filter((character) => {
      const code = character.codePointAt(0) ?? 0
      return code >= 0x20 && code !== 0x7f
    })
    .join('')
    .trim()
    .slice(0, maxLength)
}

export async function logEdgeError(
  route: string,
  code: string,
  userAgent = 'edge-function',
): Promise<void> {
  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!supabaseUrl || !serviceRoleKey) return
  try {
    const client = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
    const refCode = `ERR-${crypto.randomUUID().replace(/-/g, '').slice(0, 6).toUpperCase()}`
    await client.from('error_logs').insert({
      route: sanitizeLogValue(route, 200) || 'edge-function',
      message: sanitizeLogValue(code, 300) || 'unknown_error',
      ref_code: refCode,
      user_agent: sanitizeLogValue(userAgent, 300),
    })
  } catch {
    // Error logging must never block or break the response.
  }
}
