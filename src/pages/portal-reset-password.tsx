import { useState, type FormEvent } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router-dom'
import { z } from 'zod'

import { OrbitAuthShell } from '@/components/auth/orbit-auth-shell'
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

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setError('')
    setBusy(true)
    const values = new FormData(event.currentTarget)
    const next = String(values.get('password') ?? '')
    const confirm = String(values.get('confirmPassword') ?? '')
    if (!z.string().min(10).max(128).safeParse(next).success) {
      setError(t('auth.passwordRule'))
      setBusy(false)
      return
    }
    if (next !== confirm) {
      setError(t('auth.passwordsDoNotMatch'))
      setBusy(false)
      return
    }
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password: next })
      if (updateError) {
        setError(t('security.authFriendlyError'))
      } else {
        navigate('/portal', { replace: true })
      }
    } catch {
      setError(t('security.authFriendlyError'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <OrbitAuthShell>
      <div className="orbit-auth-stage">
        <div className="orbit-auth-card-shell is-admin">
          <div className="orbit-auth-panels">
            <section className="orbit-auth-panel">
              <div className="orbit-auth-panel-inner">
                {loading ? (
                  <p role="status" className="orbit-auth-notice">{t('portal.loading')}</p>
                ) : !user ? (
                  <>
                    <h1 className="orbit-auth-card-title">{t('portal.resetTitle')}</h1>
                    <p role="alert" className="orbit-auth-error">{t('portal.invalidReset')}</p>
                    <Link to="/portal/login" className="orbit-auth-link">
                      {t('portal.backToSignIn')}
                    </Link>
                  </>
                ) : (
                  <>
                    <p className="orbit-auth-card-eyebrow">{t('brand.studio')}</p>
                    <h1 className="orbit-auth-card-title">{t('auth.newPasswordTitle')}</h1>
                    <p className="orbit-auth-card-description">{t('auth.newPasswordDescription')}</p>
                    {error ? (
                      <div role="alert" className="orbit-auth-error">
                        <span>{error}</span>
                        <button type="button" className="orbit-auth-link" onClick={() => setError('')}>
                          {t('security.retryAction')}
                        </button>
                      </div>
                    ) : null}
                    <form className="orbit-auth-form" onSubmit={handleSubmit}>
                      <label className="orbit-auth-label">
                        {t('auth.newPassword')}
                        <div className="orbit-auth-password-wrap">
                          <input
                            type={showPassword ? 'text' : 'password'}
                            name="password"
                            value={password}
                            onChange={(event) => setPassword(event.target.value)}
                            minLength={10}
                            maxLength={128}
                            autoComplete="new-password"
                            required
                            className="orbit-auth-input orbit-auth-input-password"
                          />
                          <button
                            type="button"
                            aria-label={showPassword ? t('portal.hidePassword') : t('portal.showPassword')}
                            onClick={() => setShowPassword((visible) => !visible)}
                            className="orbit-auth-password-toggle"
                          >
                            {showPassword ? <EyeOff aria-hidden="true" className="size-4" /> : <Eye aria-hidden="true" className="size-4" />}
                            <span>{showPassword ? t('portal.hideShort') : t('portal.showShort')}</span>
                          </button>
                        </div>
                      </label>
                      <label className="orbit-auth-label">
                        {t('auth.confirmPassword')}
                        <div className="orbit-auth-password-wrap">
                          <input
                            type={showConfirmation ? 'text' : 'password'}
                            name="confirmPassword"
                            value={confirmPassword}
                            onChange={(event) => setConfirmPassword(event.target.value)}
                            minLength={10}
                            maxLength={128}
                            autoComplete="new-password"
                            required
                            className="orbit-auth-input orbit-auth-input-password"
                          />
                          <button
                            type="button"
                            aria-label={showConfirmation ? t('portal.hidePassword') : t('portal.showPassword')}
                            onClick={() => setShowConfirmation((visible) => !visible)}
                            className="orbit-auth-password-toggle"
                          >
                            {showConfirmation ? <EyeOff aria-hidden="true" className="size-4" /> : <Eye aria-hidden="true" className="size-4" />}
                            <span>{showConfirmation ? t('portal.hideShort') : t('portal.showShort')}</span>
                          </button>
                        </div>
                      </label>
                      <p className="orbit-auth-strength-text">{t('auth.passwordRule')}</p>
                      <Button type="submit" className="oa-primary-button w-full" disabled={busy}>
                        {busy ? t('auth.updatingPassword') : t('auth.updatePassword')}
                      </Button>
                    </form>
                  </>
                )}
              </div>
            </section>
          </div>
        </div>
        <p className="orbit-auth-legal-note"><Link to="/terms">{t('footer.terms')}</Link><span aria-hidden="true">·</span><Link to="/privacy">{t('footer.privacy')}</Link></p>
      </div>
    </OrbitAuthShell>
  )
}
