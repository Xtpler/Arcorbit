import { Eye, EyeOff } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { toast } from 'sonner'

import { OrbitAuthShell } from '@/components/auth/orbit-auth-shell'
import { TurnstileField, type TurnstileErrorReason } from '@/components/security/turnstile-field'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/use-auth'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { supabase } from '@/lib/supabase/client'
import { turnstileErrorMessage } from '@/lib/turnstile'

function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4" fill="currentColor">
      <path d="M21.35 11.1H12.18v2.96h5.27c-.23 1.5-1.77 4.4-5.27 4.4-3.17 0-5.76-2.62-5.76-5.86s2.59-5.86 5.76-5.86c1.8 0 3 .77 3.69 1.43l2.52-2.43C16.78 4.23 14.7 3.3 12.18 3.3 7.22 3.3 3.2 7.32 3.2 12.3s4.02 9 8.98 9c5.18 0 8.62-3.64 8.62-8.77 0-.59-.07-1.03-.15-1.43Z" />
    </svg>
  )
}

const AUTH_THROTTLE_KEY = 'arcorbit-auth-last-submit'
const OTP_LENGTH = 8
const RESEND_COOLDOWN_SECONDS = 60
const EMAIL_SCHEMA = z.string().trim().email().max(254)
const NAME_SCHEMA = z.string().trim().min(2).max(120)
const SIGNUP_PASSWORD_SCHEMA = z.string().min(10).max(128)

function getReturnPath(state: unknown, fallback = '/portal'): string {
  if (typeof state !== 'object' || state === null || !('from' in state)) {
    return fallback
  }
  const from = state.from
  return typeof from === 'string' && from.startsWith('/') && !from.startsWith('//')
    ? from
    : fallback
}

export function PortalLoginPage({ adminOnly = false }: { adminOnly?: boolean }) {
  const { t } = useTranslation()
  const { user, loading, error: sessionError } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [mode, setMode] = useState<'signin' | 'signup' | 'reset'>('signin')
  const [busy, setBusy] = useState(false)
  const [googleBusy, setGoogleBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [turnstileToken, setTurnstileToken] = useState('')
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [captchaKey, setCaptchaKey] = useState(0)
  const [resetStep, setResetStep] = useState<'email' | 'otp' | 'newPassword' | 'done'>('email')
  const [resetEmail, setResetEmail] = useState('')
  const [otpValue, setOtpValue] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [resendIn, setResendIn] = useState(0)
  const [passwordRecoveryMode, setPasswordRecoveryMode] = useState(false)
  const startedAt = useRef(0)
  const formRef = useRef<HTMLFormElement>(null)
  const otpRefs = useRef<Array<HTMLInputElement | null>>([])

  useDocumentTitle(t(adminOnly ? 'admin.loginTitle' : 'portal.dashboard'))

  useEffect(() => {
    startedAt.current = Date.now()
  }, [])

  useEffect(() => {
    if (resendIn <= 0) return
    const id = window.setInterval(() => setResendIn((v) => (v <= 1 ? 0 : v - 1)), 1000)
    return () => window.clearInterval(id)
  }, [resendIn])

  const setFriendlyError = useCallback((text: string) => {
    setMessage('')
    setError(text)
  }, [])

  const captchaErrorText = useCallback(
    (reason: TurnstileErrorReason = 'challenge') => turnstileErrorMessage(reason, t),
    [t],
  )

  const onToken = useCallback((token: string) => {
    setTurnstileToken(token)
    if (token) setError('')
  }, [])

  const onCaptchaError = useCallback(
    (reason: TurnstileErrorReason) => {
      setTurnstileToken('')
      setFriendlyError(captchaErrorText(reason))
    },
    [captchaErrorText, setFriendlyError],
  )

  // One retry action for every error; it also resets the Turnstile widget.
  function retryAuth() {
    setError('')
    setMessage('')
    setTurnstileToken('')
    setCaptchaKey((current) => current + 1)
  }

  function resetAuthForm(nextMode: 'signin' | 'signup' | 'reset') {
    const wasRecovery = passwordRecoveryMode
    formRef.current?.reset()
    setMode(nextMode)
    setMessage('')
    setError('')
    setEmail('')
    setName('')
    setPassword('')
    setNewPassword('')
    setConfirmPassword('')
    setShowPassword(false)
    setTurnstileToken('')
    setCaptchaKey((current) => current + 1)
    setBusy(false)
    setResetStep('email')
    setResetEmail('')
    setOtpValue('')
    setResendIn(0)
    setPasswordRecoveryMode(false)
    if (wasRecovery) {
      void supabase.auth.signOut({ scope: 'local' }).catch(() => undefined)
    }
  }

  if (!loading && user && !passwordRecoveryMode) {
    return (
      <Navigate
        to={getReturnPath(location.state, adminOnly ? '/admin' : '/portal')}
        replace
      />
    )
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return

    setBusy(true)
    setMessage('')
    setError('')
    const values = new FormData(event.currentTarget)
    const email = String(values.get('email') ?? '').trim()
    const passwordValue = String(values.get('password') ?? '')
    const name = String(values.get('name') ?? '').trim()
    const honeypot = String(values.get('companyWebsite') ?? '').trim()
    const parsedEmail = z.string().trim().email().max(254).safeParse(email)
    const parsedName = z.string().trim().min(2).max(120).safeParse(name)
    const passwordSchema = mode === 'signup'
      ? z.string().min(10).max(128)
      : z.string().min(1).max(128)

    if (mode !== 'reset' || resetStep === 'email') {
      if (!parsedEmail.success || (mode === 'signup' && !parsedName.success) || (mode !== 'reset' && !passwordSchema.safeParse(passwordValue).success)) {
        setError(t('portal.invalidCredentials'))
        setBusy(false)
        return
      }
    }

    const showTurnstile = !(mode === 'reset' && (resetStep === 'newPassword' || resetStep === 'done'))
    if (showTurnstile && !turnstileToken) {
      setError(captchaErrorText())
      setBusy(false)
      return
    }
    if (honeypot) { setBusy(false); return }
    if (Date.now() - startedAt.current < 3000) {
      setError(t('security.waitShort'))
      setBusy(false)
      return
    }
    let lastSubmit = 0
    try { lastSubmit = Number(window.sessionStorage.getItem(AUTH_THROTTLE_KEY) ?? 0) } catch { lastSubmit = 0 }
    if (Date.now() - lastSubmit < 30_000) {
      setError(t('security.rateShort'))
      setBusy(false)
      return
    }
    try {
      window.sessionStorage.setItem(AUTH_THROTTLE_KEY, String(Date.now()))
    } catch {
      setError(t('security.authFriendlyError'))
      setBusy(false)
      return
    }

    let completed = false
    try {
      if (mode === 'reset') {
        if (resetStep === 'email') {
          const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, { captchaToken: turnstileToken })
          // Do not reveal whether the email exists.
          const msg = (resetError?.message || '').toLowerCase()
          if (msg.includes('captcha')) {
            setError(captchaErrorText())
          } else if (msg.includes('rate') || msg.includes('too many')) {
            setError(t('security.rateShort'))
          } else {
            completed = true
            setResetEmail(email)
            setEmail('')
            setResetStep('otp')
            setOtpValue('')
            setResendIn(RESEND_COOLDOWN_SECONDS)
            setMessage(t('auth.otpSent'))
          }
        } else if (resetStep === 'otp') {
          const token = otpValue.trim()
          if (!/^\d{8}$/.test(token)) {
            setError(t('auth.otpInvalid'))
            setBusy(false)
            return
          }
          const { error: verifyError } = await supabase.auth.verifyOtp({
            email: resetEmail,
            token,
            type: 'recovery',
          })
          if (verifyError) {
            setError((verifyError.message || '').toLowerCase().includes('expired')
              ? t('auth.otpExpired')
              : t('auth.otpInvalid'))
          } else {
            completed = true
            setPasswordRecoveryMode(true)
            setResetStep('newPassword')
            setMessage(t('auth.otpVerified'))
            setNewPassword('')
            setConfirmPassword('')
          }
        } else if (resetStep === 'newPassword') {
          const next = newPassword
          const confirm = confirmPassword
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
          const { error: updateError } = await supabase.auth.updateUser({ password: next })
          if (updateError) {
            setError(t('security.authFriendlyError'))
          } else {
            completed = true
            setResetStep('done')
            setMessage(t('auth.passwordUpdated'))
            setNewPassword('')
            setConfirmPassword('')
            try { await supabase.auth.signOut({ scope: 'local' }) } catch { /* ignore */ }
          }
        }
      } else if (mode === 'signup') {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email,
          password: passwordValue,
          options: {
            data: { full_name: name },
            emailRedirectTo: `${window.location.origin}/portal`,
            captchaToken: turnstileToken,
          },
        })
        if (signUpError) {
          setError((signUpError.message || '').toLowerCase().includes('captcha')
            ? captchaErrorText()
            : t('security.authFriendlyError'))
        } else if (data.session) {
          completed = true
          toast.success(t('notifications.signedIn'))
          navigate('/portal', { replace: true })
        } else {
          completed = true
          setMessage(t('portal.checkEmail'))
        }
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password: passwordValue,
          options: { captchaToken: turnstileToken },
        })
        if (signInError) {
          const msg = (signInError.message || '').toLowerCase()
          setError(msg.includes('captcha')
            ? captchaErrorText()
            : t('security.authFriendlyError'))
        } else {
          completed = true
          toast.success(t('notifications.signedIn'))
          navigate(getReturnPath(location.state, adminOnly ? '/admin' : '/portal'), { replace: true })
        }
      }
    } catch {
      setError(t('security.authFriendlyError'))
    } finally {
      setBusy(false)
      setTurnstileToken('')
      setCaptchaKey((current) => current + 1)
      if (completed) setPassword('')
    }
  }

  async function resendOtp() {
    if (busy || resendIn > 0 || !resetEmail) return
    if (!turnstileToken) { setFriendlyError(captchaErrorText()); return }
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const { error: resendError } = await supabase.auth.resetPasswordForEmail(resetEmail, { captchaToken: turnstileToken })
      if (resendError) {
        setError((resendError.message || '').toLowerCase().includes('captcha')
          ? captchaErrorText()
          : t('security.authFriendlyError'))
      } else {
        setMessage(t('auth.otpSent'))
        setResendIn(RESEND_COOLDOWN_SECONDS)
      }
    } catch {
      setError(t('security.authFriendlyError'))
    } finally {
      setBusy(false)
      setTurnstileToken('')
      setCaptchaKey((c) => c + 1)
    }
  }

  async function continueWithGoogle() {
    if (!turnstileToken) {
      setFriendlyError(captchaErrorText())
      return
    }
    if (Date.now() - startedAt.current < 3000) {
      setError(t('security.waitShort'))
      return
    }
    try {
      const lastSubmit = Number(window.sessionStorage.getItem(AUTH_THROTTLE_KEY) ?? 0)
      if (Date.now() - lastSubmit < 30_000) {
        setError(t('security.rateShort'))
        return
      }
      window.sessionStorage.setItem(AUTH_THROTTLE_KEY, String(Date.now()))
    } catch {
      setError(t('security.authFriendlyError'))
      return
    }
    setBusy(true)
    setGoogleBusy(true)
    setError('')
    try {
      const { data: verification, error: verificationRequestError } =
        await supabase.functions.invoke('verify-turnstile', { body: { token: turnstileToken } })
      if (verificationRequestError || verification?.success !== true) {
        setError(captchaErrorText())
        return
      }

      const nextPath = getReturnPath(location.state, '/portal')
      try {
        window.sessionStorage.setItem('arcorbit-auth-next', nextPath)
      } catch {
        // Ignore storage errors; redirect still works with default /portal.
      }

      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${window.location.origin}/portal` },
      })
      if (oauthError) {
        const msg = oauthError.message.toLowerCase()
        const unavailable =
          msg.includes('provider is not enabled') ||
          msg.includes('unsupported provider') ||
          msg.includes('missing oauth') ||
          msg.includes('provider not enabled')
        setError(t(unavailable ? 'portal.googleUnavailable' : 'portal.googleFailed'))
        try {
          window.sessionStorage.removeItem('arcorbit-auth-next')
        } catch {
          // Ignore storage errors.
        }
      }
    } catch {
      setError(t('portal.googleFailed'))
    } finally {
      setBusy(false)
      setGoogleBusy(false)
      setTurnstileToken('')
      setCaptchaKey((current) => current + 1)
    }
  }

  const isSignUp = mode === 'signup'
  const isReset = mode === 'reset'
  const title = isReset
    ? (resetStep === 'otp' ? t('auth.otpTitle') : resetStep === 'newPassword' ? t('auth.newPasswordTitle') : resetStep === 'done' ? t('auth.passwordUpdatedTitle') : t('portal.resetTitle'))
    : isSignUp ? t('auth.overlay.signUpTitle') : adminOnly ? t('admin.title') : t('portal.signInTitle')
  const description = isReset
    ? (resetStep === 'otp' ? t('auth.otpDescription') : resetStep === 'newPassword' ? t('auth.newPasswordDescription') : resetStep === 'done' ? t('auth.passwordUpdatedDescription') : t('auth.resetDescription'))
    : isSignUp ? t('auth.signUpBody') : t('auth.signInBody')
  const submitLabel = isReset
    ? (resetStep === 'otp' ? (busy ? t('auth.verifying') : t('auth.verifyCode')) : resetStep === 'newPassword' ? (busy ? t('auth.updatingPassword') : t('auth.updatePassword')) : resetStep === 'done' ? t('portal.backToSignIn') : (busy ? t('portal.sending') : t('auth.sendCode')))
    : isSignUp
      ? (busy ? t('portal.signingUp') : t('portal.signUp'))
      : (busy ? t('portal.signingIn') : t('portal.signIn'))
  const showTurnstile = !(isReset && (resetStep === 'newPassword' || resetStep === 'done'))
  const emailValid = EMAIL_SCHEMA.safeParse(email).success
  const formValid = isReset
    ? resetStep === 'email'
      ? emailValid && showTurnstile && Boolean(turnstileToken)
      : resetStep === 'otp'
        ? /^\d{8}$/.test(otpValue)
        : resetStep === 'newPassword'
          ? SIGNUP_PASSWORD_SCHEMA.safeParse(newPassword).success && newPassword === confirmPassword
          : true
    : emailValid
      && (!isSignUp || NAME_SCHEMA.safeParse(name).success)
      && (isSignUp ? SIGNUP_PASSWORD_SCHEMA.safeParse(password).success : password.length > 0)
      && (!showTurnstile || Boolean(turnstileToken))
  const submitDisabled = busy || !formValid
  const displayedError = error || (sessionError && !passwordRecoveryMode ? t('security.authFriendlyError') : '')

  return (
    <OrbitAuthShell>
      <div className="orbit-auth-stage">
        <div className={`orbit-auth-card-shell ${adminOnly ? 'is-admin' : ''}`}>
          <div className="orbit-auth-panels">
            <section className="orbit-auth-panel">
              <div className="orbit-auth-panel-inner">
                {!adminOnly ? (
                  <div className="orbit-auth-mode-switch">
                    <button
                      type="button"
                      className={`orbit-auth-mode-button ${!isSignUp ? 'is-active' : ''}`}
                      onClick={() => resetAuthForm('signin')}
                      aria-pressed={!isSignUp}
                    >
                      {t('portal.signIn')}
                    </button>
                    <button
                      type="button"
                      className={`orbit-auth-mode-button ${isSignUp ? 'is-active' : ''}`}
                      onClick={() => resetAuthForm('signup')}
                      aria-pressed={isSignUp}
                    >
                      {t('portal.signUp')}
                    </button>
                  </div>
                ) : null}
                <p className="orbit-auth-card-eyebrow">{adminOnly ? t('admin.title') : t('brand.studio')}</p>
                <h1 className="orbit-auth-card-title">{title}</h1>
                <p className="orbit-auth-card-description">{description}</p>

                {displayedError ? (
                  <div role="alert" className="orbit-auth-error">
                    <span>{displayedError}</span>
                    <button type="button" className="orbit-auth-link" onClick={retryAuth}>
                      {t('security.retryAction')}
                    </button>
                  </div>
                ) : message ? (
                  <p role="status" className="orbit-auth-notice">{message}</p>
                ) : null}

                {isReset && resetStep === 'done' ? (
                  <Button type="button" className="oa-primary-button w-full" onClick={() => resetAuthForm('signin')}>
                    {t('portal.backToSignIn')}
                  </Button>
                ) : (
                  <form ref={formRef} className="orbit-auth-form" onSubmit={handleSubmit}>
                    <input type="text" name="companyWebsite" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 opacity-0" />

                    {isSignUp ? (
                      <label className="orbit-auth-label">
                        {t('portal.name')}
                        <input name="name" type="text" autoComplete="name" required value={name} onChange={(e) => setName(e.target.value)} className="orbit-auth-input" />
                      </label>
                    ) : null}

                    {(!isReset || resetStep === 'email') ? (
                      <label className="orbit-auth-label">
                        {t('portal.email')}
                        <input name="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="orbit-auth-input" />
                      </label>
                    ) : null}

                    {isReset && resetStep === 'otp' ? (
                      <div className="orbit-auth-label">
                        <span>{t('auth.otpLabel')}</span>
                        <div className="orbit-auth-otp" dir="ltr">
                          {Array.from({ length: OTP_LENGTH }).map((_, i) => (
                            <input
                              key={i}
                              ref={(el) => { otpRefs.current[i] = el }}
                              inputMode="numeric"
                              autoComplete={i === 0 ? 'one-time-code' : 'off'}
                              pattern="[0-9]*"
                              maxLength={1}
                              className="orbit-auth-otp-input"
                              value={otpValue[i] ?? ''}
                              aria-label={`${t('auth.otpDigit')} ${i + 1}`}
                              onChange={(e) => {
                                const digit = e.target.value.replace(/\D/g, '').slice(-1)
                                const chars = otpValue.padEnd(OTP_LENGTH, ' ').split('').map((c) => (c === ' ' ? '' : c))
                                chars[i] = digit
                                const next = chars.join('').slice(0, OTP_LENGTH)
                                setOtpValue(next)
                                if (digit && i < OTP_LENGTH - 1) otpRefs.current[i + 1]?.focus()
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Backspace' && !otpValue[i] && i > 0) otpRefs.current[i - 1]?.focus()
                              }}
                              onPaste={(e) => {
                                const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, OTP_LENGTH)
                                if (!pasted) return
                                e.preventDefault()
                                setOtpValue(pasted)
                                const focusIndex = Math.min(pasted.length, OTP_LENGTH - 1)
                                otpRefs.current[focusIndex]?.focus()
                              }}
                            />
                          ))}
                        </div>
                        <div className="orbit-auth-resend-row">
                          <button type="button" className="orbit-auth-link" disabled={busy || resendIn > 0} onClick={() => void resendOtp()}>
                            {resendIn > 0 ? `${t('auth.resendCodeIn')} ${resendIn}s` : t('auth.resendCode')}
                          </button>
                        </div>
                      </div>
                    ) : null}

                    {isReset && resetStep === 'newPassword' ? (
                      <>
                        <label className="orbit-auth-label">
                          {t('auth.newPassword')}
                          <div className="orbit-auth-password-wrap">
                            <input name="newPassword" type={showPassword ? 'text' : 'password'} autoComplete="new-password" required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="orbit-auth-input orbit-auth-input-password" />
                            <button type="button" className="orbit-auth-password-toggle" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? t('portal.hidePassword') : t('portal.showPassword')} aria-pressed={showPassword}>
                              {showPassword ? <EyeOff aria-hidden="true" className="size-4" /> : <Eye aria-hidden="true" className="size-4" />}
                              <span>{showPassword ? t('portal.hideShort') : t('portal.showShort')}</span>
                            </button>
                          </div>
                        </label>
                        <label className="orbit-auth-label">
                          {t('auth.confirmPassword')}
                          <input name="confirmPassword" type={showPassword ? 'text' : 'password'} autoComplete="new-password" required value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="orbit-auth-input" />
                        </label>
                        <p className="orbit-auth-strength-text">{t('auth.passwordRule')}</p>
                      </>
                    ) : null}

                    {!isReset ? (
                      <div className="orbit-auth-label">
                        <span>{t('portal.password')}</span>
                        <div className="orbit-auth-password-wrap">
                          <input name="password" type={showPassword ? 'text' : 'password'} autoComplete={isSignUp ? 'new-password' : 'current-password'} required value={password} onChange={(e) => setPassword(e.target.value)} className="orbit-auth-input orbit-auth-input-password" />
                          <button type="button" className="orbit-auth-password-toggle" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? t('portal.hidePassword') : t('portal.showPassword')} aria-pressed={showPassword}>
                            {showPassword ? <EyeOff aria-hidden="true" className="size-4" /> : <Eye aria-hidden="true" className="size-4" />}
                            <span>{showPassword ? t('portal.hideShort') : t('portal.showShort')}</span>
                          </button>
                        </div>
                        {isSignUp ? <p className="orbit-auth-strength-text">{t('auth.passwordRule')}</p> : null}
                      </div>
                    ) : null}

                    {!isSignUp && !isReset && !adminOnly ? (
                      <div className="orbit-auth-forgot-row">
                        <button type="button" className="orbit-auth-link" onClick={() => resetAuthForm('reset')}>{t('portal.forgotPassword')}</button>
                      </div>
                    ) : null}

                    {showTurnstile ? (
                      <TurnstileField
                        key={captchaKey}
                        onToken={onToken}
                        onError={onCaptchaError}
                        hideInlineError
                      />
                    ) : null}
                    <Button type="submit" className="oa-primary-button w-full" disabled={submitDisabled}>
                      {submitLabel}
                    </Button>
                  </form>
                )}

                {!isReset && !adminOnly ? (
                  <>
                    <div className="orbit-auth-divider"><span>{t('portal.or')}</span></div>
                    <Button type="button" variant="secondary" disabled={busy || !turnstileToken} onClick={() => void continueWithGoogle()} className="oa-google-button w-full">
                      <GoogleMark />
                      {googleBusy ? t('portal.googleRedirecting') : t('portal.google')}
                    </Button>
                  </>
                ) : null}

                {isReset && resetStep !== 'done' ? (
                  <div className="orbit-auth-reset-back">
                    <button type="button" className="orbit-auth-link" onClick={() => resetAuthForm('signin')}>{t('portal.backToSignIn')}</button>
                  </div>
                ) : null}

                {!isSignUp && !isReset && !adminOnly ? (
                  <p className="orbit-auth-switch-copy">{t('auth.noAccount')} <button type="button" className="orbit-auth-link orbit-auth-inline-link" onClick={() => resetAuthForm('signup')}>{t('portal.signUp')}</button></p>
                ) : null}
                {isSignUp ? (
                  <p className="orbit-auth-switch-copy">{t('auth.haveAccount')} <button type="button" className="orbit-auth-link orbit-auth-inline-link" onClick={() => resetAuthForm('signin')}>{t('portal.signIn')}</button></p>
                ) : null}
                <p className="orbit-auth-secure-note">{t('auth.securePortal')}</p>
              </div>
            </section>

            {!adminOnly ? (
              <aside className="orbit-auth-brand-panel" aria-hidden="true">
                <svg className="orbit-auth-brand-art" viewBox="0 0 420 520" preserveAspectRatio="xMidYMax meet" fill="none">
                  <path className="art-arch" d="M56 519V228C56 126 125 57 210 57s154 69 154 171v291" strokeWidth="2.5" strokeLinecap="round" />
                  <path className="art-base" d="M0 519h420" strokeWidth="1" />
                  <ellipse className="art-orbit" cx="210" cy="246" rx="168" ry="58" transform="rotate(-18 210 246)" strokeWidth="1.25" />
                  <ellipse className="art-orbit-alt" cx="210" cy="246" rx="168" ry="58" transform="rotate(24 210 246)" strokeWidth="1.25" />
                  <circle className="art-center" cx="210" cy="246" r="5" />
                  <circle className="art-dot" cx="366" cy="200" r="3.5" />
                  <circle className="art-dot" cx="78" cy="302" r="2.5" />
                </svg>
              </aside>
            ) : null}
          </div>

          {adminOnly ? <p className="orbit-auth-admin-note">{t('admin.authHint')}</p> : null}
        </div>
        <p className="orbit-auth-legal-note"><Link to="/terms">{t('footer.terms')}</Link><span aria-hidden="true">·</span><Link to="/privacy">{t('footer.privacy')}</Link></p>
      </div>
    </OrbitAuthShell>
  )
}
