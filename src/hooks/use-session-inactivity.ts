import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'

import { supabase } from '@/lib/supabase/client'

const INACTIVITY_LIMIT_MS = 30 * 60 * 1000
const ACTIVITY_EVENTS = ['pointerdown', 'keydown', 'scroll', 'touchstart'] as const

export function useSessionInactivity(enabled: boolean, redirectTo: string): void {
  const navigate = useNavigate()

  useEffect(() => {
    if (!enabled) return undefined

    let timeoutId: number
    const resetTimer = () => {
      window.clearTimeout(timeoutId)
      timeoutId = window.setTimeout(() => {
        void supabase.auth.signOut()
          .then(({ error }) => {
            if (error) console.error('Automatic session sign-out failed:', error.code)
          })
          .catch((error: unknown) => {
            console.error(
              'Automatic session sign-out failed:',
              error instanceof Error ? error.name : 'unknown',
            )
          })
          .finally(() => {
            navigate(redirectTo, { replace: true, state: { reason: 'inactivity' } })
          })
      }, INACTIVITY_LIMIT_MS)
    }

    resetTimer()
    ACTIVITY_EVENTS.forEach((event) => {
      window.addEventListener(event, resetTimer, { passive: true })
    })
    return () => {
      window.clearTimeout(timeoutId)
      ACTIVITY_EVENTS.forEach((event) => {
        window.removeEventListener(event, resetTimer)
      })
    }
  }, [enabled, navigate, redirectTo])
}
