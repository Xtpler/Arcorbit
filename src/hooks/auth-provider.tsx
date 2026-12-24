import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'

import { AuthContext } from '@/hooks/auth-context'
import { supabase } from '@/lib/supabase/client'

async function syncOwnProfile(user: User): Promise<void> {
  const metadata = (user.user_metadata ?? {}) as Record<string, unknown>
  const fullName =
    typeof metadata.full_name === 'string' && metadata.full_name.trim()
      ? metadata.full_name.trim().slice(0, 120)
      : typeof metadata.name === 'string' && metadata.name.trim()
        ? metadata.name.trim().slice(0, 120)
        : null
  const avatarUrl =
    typeof metadata.avatar_url === 'string' && metadata.avatar_url.trim()
      ? metadata.avatar_url.trim()
      : typeof metadata.picture === 'string' && metadata.picture.trim()
        ? metadata.picture.trim()
        : null
  const email = typeof user.email === 'string' && user.email.trim() ? user.email.trim() : null

  // Profile row is created by the DB trigger on auth.users insert.
  // Update own row via RLS (no service role, no policy weakening).
  const payload: { email: string | null; full_name?: string; avatar_url?: string } = { email }
  if (fullName) payload.full_name = fullName
  if (avatarUrl) payload.avatar_url = avatarUrl

  const { error } = await supabase.from('profiles').update(payload).eq('id', user.id)
  if (error) {
    // Non-blocking: session is still valid; profile sync can be retried on next sign-in.
    console.warn('Profile sync skipped:', error.message)
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const syncedUserIdRef = useRef<string | null>(null)

  useEffect(() => {
    let active = true
    let unsubscribe: (() => void) | undefined

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (active) {
        setSession(nextSession)
        setError(null)
        setLoading(false)
      }
    })
    unsubscribe = () => subscription.unsubscribe()

    void supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) {
        return
      }
      if (sessionError) {
        setError(sessionError.message)
      }
      setSession(data.session)
      setLoading(false)
    }).catch((cause: unknown) => {
      if (!active) {
        return
      }
      setError(
        cause instanceof Error
          ? cause.message
          : 'Supabase authentication could not be initialized.',
      )
      setLoading(false)
    })

    return () => {
      active = false
      unsubscribe?.()
    }
  }, [])

  useEffect(() => {
    const user = session?.user
    if (!user) {
      syncedUserIdRef.current = null
      return
    }
    if (syncedUserIdRef.current === user.id) return
    syncedUserIdRef.current = user.id
    void syncOwnProfile(user)
  }, [session?.user])

  return (
    <AuthContext.Provider
      value={{ session, user: session?.user ?? null, loading, error }}
    >
      {children}
    </AuthContext.Provider>
  )
}
