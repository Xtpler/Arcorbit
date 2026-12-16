import { useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'

import { AuthContext } from '@/hooks/auth-context'
import { supabase } from '@/lib/supabase/client'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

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

  return (
    <AuthContext.Provider
      value={{ session, user: session?.user ?? null, loading, error }}
    >
      {children}
    </AuthContext.Provider>
  )
}
