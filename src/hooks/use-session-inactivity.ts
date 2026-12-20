import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'

import { supabase } from '@/lib/supabase/client'

const INACTIVITY_LIMIT_MS = 30 * 60 * 1000
const SESSION_WARNING_MS = 29 * 60 * 1000
const ACTIVITY_EVENTS = ['pointerdown', 'keydown', 'scroll', 'touchstart'] as const

export function useSessionInactivity(enabled: boolean, redirectTo: string): void {
  const { t } = useTranslation()
  const navigate = useNavigate()

  useEffect(() => {
    if (!enabled) return undefined

    let timeoutId: number
    let warningTimeoutId: number
    const resetTimer = () => {
      window.clearTimeout(timeoutId)
      window.clearTimeout(warningTimeoutId)
      warningTimeoutId = window.setTimeout(() => {
        toast.info(t('runtime.sessionExpiring'))
      }, SESSION_WARNING_MS)
      timeoutId = window.setTimeout(() => {
        void supabase.auth.signOut()
          .then(({ error }) => {
            if (error) {
              console.error('Automatic session sign-out failed:', error.code)
              toast.error(t('portal.actionError'))
            } else {
              toast.info(t('runtime.sessionExpired'))
            }
          })
          .catch((error: unknown) => {
            console.error(
              'Automatic session sign-out failed:',
              error instanceof Error ? error.name : 'unknown',
            )
            toast.error(t('portal.actionError'))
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
      window.clearTimeout(warningTimeoutId)
      ACTIVITY_EVENTS.forEach((event) => {
        window.removeEventListener(event, resetTimer)
      })
    }
  }, [enabled, navigate, redirectTo, t])
}
