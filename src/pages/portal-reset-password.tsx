import { useState, type FormEvent } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router-dom'
import { z } from 'zod'

import { PortalFrame } from '@/components/portal/portal-frame'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/use-auth'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { supabase } from '@/lib/supabase/client'

export function PortalResetPasswordPage() {
  const { t } = useTranslation()
  const { user, loading } = useAuth()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmation, setShowConfirmation] = useState(false)
  useDocumentTitle(t('portal.resetTitle'))

  if (loading) {
    return (
      <PortalFrame>
        <p role="status" className="rounded-card border border-line bg-card p-6 text-sm text-muted-foreground">
          {t('portal.loading')}
        </p>
      </PortalFrame>
    )
  }

  if (!user) {
    return (
      <PortalFrame>
        <div className="mx-auto max-w-lg rounded-card border border-line bg-card p-6">
          <p role="alert" className="text-sm text-glow">{t('portal.invalidReset')}</p>
          <Link to="/portal/login" className="mt-4 inline-block text-sm text-accent-text underline">
            {t('portal.backToSignIn')}
          </Link>
        </div>
      </PortalFrame>
    )
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) {
      return
    }
    setError('')
    setBusy(true)
    const values = new FormData(event.currentTarget)
    const password = String(values.get('password') ?? '')
    const confirmPassword = String(values.get('confirmPassword') ?? '')
    if (!z.string().min(10).max(128).safeParse(password).success) {
      setError(t('portal.invalidCredentials'))
      setBusy(false)
      return
    }
    if (password !== confirmPassword) {
      setError(t('portal.passwordMismatch'))
      setBusy(false)
      return
    }
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password })
      if (updateError) {
        setError(t('portal.authError'))
      } else {
        navigate('/portal', { replace: true })
      }
    } catch {
      setError(t('portal.authError'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <PortalFrame>
      <section className="mx-auto max-w-lg rounded-card border border-line bg-card p-6 sm:p-9">
        <h1 className="text-3xl font-semibold">{t('portal.resetTitle')}</h1>
        <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
          <div className="block text-sm font-medium">
            <label htmlFor="reset-password">{t('portal.password')}</label>
            <div className="mt-1.5 flex h-11 rounded-button border border-line bg-background focus-within:ring-2 focus-within:ring-ring">
              <input
                id="reset-password"
                type={showPassword ? 'text' : 'password'}
                name="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                minLength={10}
                maxLength={128}
                autoComplete="new-password"
                required
                dir="ltr"
                className="h-full min-w-0 flex-1 rounded-button bg-transparent px-3 text-sm outline-none"
              />
              <button
                type="button"
                aria-label={showPassword ? t('portal.hidePassword') : t('portal.showPassword')}
                onClick={() => setShowPassword((visible) => !visible)}
                className="px-3 text-muted-foreground hover:text-foreground"
              >
                {showPassword ? <EyeOff aria-hidden="true" className="size-4" /> : <Eye aria-hidden="true" className="size-4" />}
              </button>
            </div>
            <div className="mt-2" aria-live="polite">
              <div className="h-1 overflow-hidden rounded-full bg-line">
                <div className={`h-full transition-all ${password.length >= 14 ? 'w-full bg-quantum-cyan' : password.length >= 10 ? 'w-2/3 bg-gate-violet' : password.length >= 6 ? 'w-1/3 bg-glow' : 'w-0'}`} />
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {t(password.length >= 14 ? 'portal.passwordStrong' : password.length >= 10 ? 'portal.passwordGood' : 'portal.passwordWeak')}
              </p>
            </div>
          </div>
          <div className="block text-sm font-medium">
            <label htmlFor="confirm-reset-password">{t('portal.confirmPassword')}</label>
            <div className="mt-1.5 flex h-11 rounded-button border border-line bg-background focus-within:ring-2 focus-within:ring-ring">
              <input
                id="confirm-reset-password"
                type={showConfirmation ? 'text' : 'password'}
                name="confirmPassword"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                minLength={10}
                maxLength={128}
                autoComplete="new-password"
                required
                dir="ltr"
                className="h-full min-w-0 flex-1 rounded-button bg-transparent px-3 text-sm outline-none"
              />
              <button
                type="button"
                aria-label={showConfirmation ? t('portal.hidePassword') : t('portal.showPassword')}
                onClick={() => setShowConfirmation((visible) => !visible)}
                className="px-3 text-muted-foreground hover:text-foreground"
              >
                {showConfirmation ? <EyeOff aria-hidden="true" className="size-4" /> : <Eye aria-hidden="true" className="size-4" />}
              </button>
            </div>
          </div>
          {error ? <p role="alert" className="text-sm text-glow">{error}</p> : null}
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? t('portal.sending') : t('portal.resetPassword')}
          </Button>
        </form>
      </section>
    </PortalFrame>
  )
}
