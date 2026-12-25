import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { Eye, EyeOff } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { toast } from 'sonner'

import { Logo } from '@/components/brand/logo'
import { OrbitAuthShell } from '@/components/auth/orbit-auth-shell'
import { TurnstileField } from '@/components/security/turnstile-field'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/use-auth'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { supabase } from '@/lib/supabase/client'

function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4" fill="currentColor">
      <path d="M21.35 11.1H12.18v2.96h5.27c-.23 1.5-1.77 4.4-5.27 4.4-3.17 0-5.76-2.62-5.76-5.86s2.59-5.86 5.76-5.86c1.8 0 3 .77 3.69 1.43l2.52-2.43C16.78 4.23 14.7 3.3 12.18 3.3 7.22 3.3 3.2 7.32 3.2 12.3s4.02 9 8.98 9c5.18 0 8.62-3.64 8.62-8.77 0-.59-.07-1.03-.15-1.43Z" />
    </svg>
  )
}

function OrbitSphere({ className, delay = 0, size = 180 }: { className?: string; delay?: number; size?: number }) {
  return (
    <motion.div className={className} aria-hidden="true" style={{ width: size, height: size }}
      animate={{ y: [0, -10, 0], x: [0, 6, 0] }}
      transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut', delay }}>
      <svg viewBox="0 0 200 200" className="size-full">
        <defs>
          <radialGradient id={`oa-sphere-${size}-${delay}`} cx="35%" cy="30%" r="75%">
            <stop offset="0%" stopColor="#A78BFA" stopOpacity="0.9" />
            <stop offset="45%" stopColor="#6D28D9" stopOpacity="0.75" />
            <stop offset="100%" stopColor="#08070D" stopOpacity="0.95" />
          </radialGradient>
        </defs>
        <circle cx="100" cy="100" r="92" fill={`url(#oa-sphere-${size}-${delay})`} />
        <ellipse cx="100" cy="100" rx="118" ry="34" fill="none" stroke="#22D3EE" strokeOpacity="0.45" strokeWidth="1" transform="rotate(-18 100 100)" />
        <ellipse cx="100" cy="100" rx="118" ry="34" fill="none" stroke="#8B5CF6" strokeOpacity="0.2" strokeWidth="0.8" transform="rotate(18 100 100)" />
        <circle cx="192" cy="58" r="3" fill="#22D3EE" />
        <circle cx="72" cy="58" r="10" fill="#FFFFFF" fillOpacity="0.06" />
      </svg>
    </motion.div>
  )
}

type AuthMode = 'signin' | 'signup' | 'reset'
type ResetStep = 'email' | 'otp' | 'newPassword' | 'done'
const AUTH_THROTTLE_KEY = 'arcorbit-auth-last-submit'
const OTP_LENGTH = 6
const RESEND_COOLDOWN_SECONDS = 60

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
  const [mode, setMode] = useState<AuthMode>('signin')
  const [busy, setBusy] = useState(false)
  const [googleBusy, setGoogleBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [turnstileToken, setTurnstileToken] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [captchaKey, setCaptchaKey] = useState(0)
  const [resetStep, setResetStep] = useState<ResetStep>('email')
  const [resetEmail, setResetEmail] = useState('')
  const [otpValue, setOtpValue] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [resendIn, setResendIn] = useState(0)
  const [passwordRecoveryMode, setPasswordRecoveryMode] = useState(false)
  const startedAt = useRef(0)
  const formRef = useRef<HTMLFormElement>(null)
  const otpRefs = useRef<Array<HTMLInputElement | null>>([])
  const onToken = useCallback((token: string) => {
    setTurnstileToken(token)
  }, [])
  const onCaptchaError = useCallback(() => {
    setTurnstileToken('')
  }, [])
  useEffect(() => {
    startedAt.current = Date.now()
  }, [])

  useEffect(() => {
    if (resendIn <= 0) return
    const id = window.setInterval(() => setResendIn((v) => (v <= 1 ? 0 : v - 1)), 1000)
    return () => window.clearInterval(id)
  }, [resendIn])

  function resetAuthForm(nextMode: AuthMode) {
    const wasRecovery = passwordRecoveryMode
    formRef.current?.reset()
    setMode(nextMode)
    setMessage('')
    setError('')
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
  useDocumentTitle(t(adminOnly ? 'admin.loginTitle' : 'portal.dashboard'))

  const reduceMotion = useReducedMotion()
  const isRtl = typeof document !== 'undefined' && document.documentElement.dir === 'rtl'
  const isSignUp = mode === 'signup'
  const panelTransition = reduceMotion
    ? ({ duration: 0 } as const)
    : ({ duration: 0.55, ease: [0.22, 1, 0.36, 1] as [number, number, number, number] })
  const fadeTransition = reduceMotion
    ? ({ duration: 0 } as const)
    : ({ duration: 0.28, ease: 'easeOut' as const })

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
    const password = String(values.get('password') ?? '')
    const name = String(values.get('name') ?? '').trim()
    const honeypot = String(values.get('companyWebsite') ?? '').trim()
    const parsedEmail = z.string().trim().email().max(254).safeParse(email)
    const parsedName = z.string().trim().min(2).max(120).safeParse(name)
    const passwordSchema = mode === 'signup'
      ? z.string().min(10).max(128)
      : z.string().min(1).max(128)

    if (mode !== 'reset' || resetStep === 'email') {
      if (!parsedEmail.success || (mode === 'signup' && !parsedName.success) || (mode !== 'reset' && !passwordSchema.safeParse(password).success)) {
        setError(t('portal.invalidCredentials'))
        setBusy(false)
        return
      }
    }

    if (!(mode === 'reset' && resetStep === 'newPassword')) {
      if (!turnstileToken) {
        setError(t('security.turnstileFailed'))
        setBusy(false)
        return
      }
    }
    if (honeypot) { setBusy(false); return }
    if (Date.now() - startedAt.current < 3000) {
      setError(t('security.waitBeforeSubmit'))
      setBusy(false)
      return
    }
    let lastSubmit = 0
    try { lastSubmit = Number(window.sessionStorage.getItem(AUTH_THROTTLE_KEY) ?? 0) } catch { lastSubmit = 0 }
    if (Date.now() - lastSubmit < 30_000) {
      setError(t('security.throttle'))
      setBusy(false)
      return
    }
    try { window.sessionStorage.setItem(AUTH_THROTTLE_KEY, String(Date.now())) } catch { setError(t('portal.authError')); setBusy(false); return }

    let completed = false
    try {
      if (mode === 'reset') {
        if (resetStep === 'email') {
          const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, { captchaToken: turnstileToken })
          // Do not reveal whether the email exists.
          if (resetError) {
            const msg = (resetError.message || '').toLowerCase()
            if (msg.includes('captcha')) setError(t('security.turnstileFailed'))
            else if (msg.includes('rate') || msg.includes('too many')) setError(t('security.throttle'))
            else {
              completed = true
              setResetEmail(email)
              setResetStep('otp')
              setOtpValue('')
              setResendIn(RESEND_COOLDOWN_SECONDS)
              setMessage(t('auth.otpSent'))
            }
          } else {
            completed = true
            setResetEmail(email)
            setResetStep('otp')
            setOtpValue('')
            setResendIn(RESEND_COOLDOWN_SECONDS)
            setMessage(t('auth.otpSent'))
          }
        } else if (resetStep === 'otp') {
          const token = otpValue.trim()
          if (!/^\d{6}$/.test(token)) {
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
            const msg = (verifyError.message || '').toLowerCase()
            if (msg.includes('expired')) setError(t('auth.otpExpired'))
            else setError(t('auth.otpInvalid'))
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
          const passSchema = z.string().min(10).max(128)
          if (!passSchema.safeParse(next).success) {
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
            setError(t('portal.authError'))
          } else {
            completed = true
            setResetStep('done')
            setMessage(t('auth.passwordUpdated'))
            setNewPassword('')
            setConfirmPassword('')
            try { await supabase.auth.signOut({ scope: 'local' }) } catch { /* ignore */ }
            // keep passwordRecoveryMode true until user returns to sign-in
          }
        }
      } else if (mode === 'signup') {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: name },
            emailRedirectTo: `${window.location.origin}/portal`,
            captchaToken: turnstileToken,
          },
        })
        if (signUpError) {
          setError(t('portal.authError'))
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
          password,
          options: { captchaToken: turnstileToken },
        })
        if (signInError) {
          setError(t('portal.authError'))
        } else {
          completed = true
          toast.success(t('notifications.signedIn'))
          navigate(getReturnPath(location.state, adminOnly ? '/admin' : '/portal'), { replace: true })
        }
      }
    } catch {
      setError(t('portal.authError'))
    } finally {
      setBusy(false)
      setTurnstileToken('')
      setCaptchaKey((current) => current + 1)
      if (completed) setPassword('')
    }
  }

  async function resendOtp() {
    if (busy || resendIn > 0 || !resetEmail) return
    if (!turnstileToken) { setError(t('security.turnstileFailed')); return }
    setBusy(true)
    setError('')
    setMessage('')
    try {
      await supabase.auth.resetPasswordForEmail(resetEmail, { captchaToken: turnstileToken })
      setMessage(t('auth.otpSent'))
      setResendIn(RESEND_COOLDOWN_SECONDS)
    } catch {
      setError(t('portal.authError'))
    } finally {
      setBusy(false)
      setTurnstileToken('')
      setCaptchaKey((c) => c + 1)
    }
  }

  async function continueWithGoogle() {
    if (!turnstileToken) {
      return
    }
    if (Date.now() - startedAt.current < 3000) {
      setError(t('security.waitBeforeSubmit'))
      return
    }
    try {
      const lastSubmit = Number(window.sessionStorage.getItem(AUTH_THROTTLE_KEY) ?? 0)
      if (Date.now() - lastSubmit < 30_000) {
        setError(t('security.throttle'))
        return
      }
      window.sessionStorage.setItem(AUTH_THROTTLE_KEY, String(Date.now()))
    } catch {
      setError(t('portal.authError'))
      return
    }
    setBusy(true)
    setGoogleBusy(true)
    setError('')
    try {
      const { data: verification, error: verificationRequestError } =
        await supabase.functions.invoke('verify-turnstile', {
          body: { token: turnstileToken },
        })
      if (verificationRequestError || verification?.success !== true) {
        setError(t('security.turnstileFailed'))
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


  const formPanel = (panelMode: 'signin' | 'signup') => {
    const active = panelMode === 'signin' ? mode !== 'signup' : mode === 'signup'
    const panelIsReset = panelMode === 'signin' && mode === 'reset'
    const title = panelIsReset
      ? (resetStep === 'otp' ? t('auth.otpTitle') : resetStep === 'newPassword' ? t('auth.newPasswordTitle') : resetStep === 'done' ? t('auth.passwordUpdatedTitle') : t('portal.resetTitle'))
      : panelMode === 'signup' ? t('portal.signUp') : t('portal.signInTitle')
    const description = panelIsReset
      ? (resetStep === 'otp' ? t('auth.otpDescription') : resetStep === 'newPassword' ? t('auth.newPasswordDescription') : resetStep === 'done' ? t('auth.passwordUpdatedDescription') : t('auth.resetDescription'))
      : panelMode === 'signup' ? t('auth.signUpBody') : t('auth.signInBody')
    const submitLabel = panelIsReset
      ? (resetStep === 'otp' ? (busy ? t('auth.verifying') : t('auth.verifyCode')) : resetStep === 'newPassword' ? (busy ? t('auth.updatingPassword') : t('auth.updatePassword')) : resetStep === 'done' ? t('portal.backToSignIn') : (busy ? t('portal.sending') : t('auth.sendCode')))
      : panelMode === 'signup'
        ? (busy ? t('portal.signingUp') : t('portal.signUp'))
        : (busy ? t('portal.signingIn') : t('portal.signIn'))

    const showTurnstile = !(panelIsReset && (resetStep === 'newPassword' || resetStep === 'done'))
    const submitDisabled = busy || (showTurnstile && !turnstileToken)

    return (
      <div className={`orbit-auth-panel ${active ? 'is-active' : ''} ${panelMode === 'signup' ? 'is-signup' : 'is-signin'}`}>
        <div className="orbit-auth-panel-inner">
          <p className="orbit-auth-card-eyebrow">{adminOnly ? t('admin.title') : t('auth.orbit.eyebrow')}</p>
          <h1 className="orbit-auth-card-title">{title}</h1>
          <p className="orbit-auth-card-description">{description}</p>
          {sessionError && !passwordRecoveryMode ? <p role="alert" className="orbit-auth-error">{sessionError}</p> : null}
          <AnimatePresence mode="wait" initial={false}>
            {message ? (
              <motion.p key={message} role="status" className="orbit-auth-notice" initial={{ opacity: 0, y: reduceMotion ? 0 : 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={fadeTransition}>{message}</motion.p>
            ) : null}
          </AnimatePresence>
          <AnimatePresence mode="wait" initial={false}>
            {error ? (
              <motion.p key={error} role="alert" className="orbit-auth-error" initial={{ opacity: 0, y: reduceMotion ? 0 : 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={fadeTransition}>{error}</motion.p>
            ) : null}
          </AnimatePresence>

          {active ? (
            <>
              {panelIsReset && resetStep === 'done' ? (
                <div className="orbit-auth-form">
                  <Button type="button" className="oa-primary-button w-full" onClick={() => resetAuthForm('signin')}>{t('portal.backToSignIn')}</Button>
                </div>
              ) : (
                <form ref={formRef} className="orbit-auth-form" onSubmit={handleSubmit}>
                  <input type="text" name="companyWebsite" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 opacity-0" />

                  {mode === 'signup' && panelMode === 'signup' ? (
                    <label className="orbit-auth-label">
                      {t('portal.name')}
                      <input name="name" type="text" autoComplete="name" required className="orbit-auth-input" />
                    </label>
                  ) : null}

                  {(!panelIsReset || resetStep === 'email') ? (
                    <label className="orbit-auth-label">
                      {t('portal.email')}
                      <input name="email" type="email" autoComplete="email" required className="orbit-auth-input" defaultValue={resetStep === 'email' ? resetEmail : undefined} />
                    </label>
                  ) : null}

                  {panelIsReset && resetStep === 'otp' ? (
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

                  {panelIsReset && resetStep === 'newPassword' ? (
                    <>
                      <label className="orbit-auth-label">
                        {t('auth.newPassword')}
                        <div className="orbit-auth-password-wrap">
                          <input name="newPassword" type={showPassword ? 'text' : 'password'} autoComplete="new-password" required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="orbit-auth-input orbit-auth-input-password" />
                          <button type="button" className="orbit-auth-password-toggle" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? t('portal.hidePassword') : t('portal.showPassword')} aria-pressed={showPassword}>
                            {showPassword ? <EyeOff aria-hidden="true" className="size-4" /> : <Eye aria-hidden="true" className="size-4" />}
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

                  {!panelIsReset && mode !== 'reset' ? (
                    <div className="orbit-auth-label">
                      <span>{t('portal.password')}</span>
                      <div className="orbit-auth-password-wrap">
                        <input name="password" type={showPassword ? 'text' : 'password'} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} required value={password} onChange={(e) => setPassword(e.target.value)} className="orbit-auth-input orbit-auth-input-password" />
                        <button type="button" className="orbit-auth-password-toggle" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? t('portal.hidePassword') : t('portal.showPassword')} aria-pressed={showPassword}>
                          {showPassword ? <EyeOff aria-hidden="true" className="size-4" /> : <Eye aria-hidden="true" className="size-4" />}
                        </button>
                      </div>
                      {mode === 'signup' && panelMode === 'signup' ? <p className="orbit-auth-strength-text">{t('auth.passwordRule')}</p> : null}
                    </div>
                  ) : null}

                  {mode === 'signin' && panelMode === 'signin' && !adminOnly ? (
                    <div className="orbit-auth-forgot-row">
                      <button type="button" className="orbit-auth-link" onClick={() => resetAuthForm('reset')}>{t('portal.forgotPassword')}</button>
                    </div>
                  ) : null}

                  {showTurnstile ? <TurnstileField key={captchaKey} onToken={onToken} onError={onCaptchaError} /> : null}
                  <Button type="submit" className="oa-primary-button w-full" disabled={submitDisabled}>{submitLabel}</Button>
                </form>
              )}
            </>
          ) : null}

          {active && mode !== 'reset' && !adminOnly ? (
            <>
              <div className="orbit-auth-divider"><span>{t('portal.or')}</span></div>
              <Button type="button" variant="secondary" disabled={busy || !turnstileToken} onClick={() => void continueWithGoogle()} className="oa-google-button w-full">
                <GoogleMark />
                {googleBusy ? t('portal.googleRedirecting') : t('portal.google')}
              </Button>
            </>
          ) : null}

          {active && panelIsReset && resetStep !== 'done' ? (
            <div className="orbit-auth-reset-back">
              <button type="button" className="orbit-auth-link" onClick={() => resetAuthForm('signin')}>{t('portal.backToSignIn')}</button>
            </div>
          ) : null}

          {active && panelMode === 'signin' && mode !== 'reset' && !adminOnly ? (
            <p className="orbit-auth-switch-copy">{t('auth.noAccount')} <button type="button" className="orbit-auth-link orbit-auth-inline-link" onClick={() => resetAuthForm('signup')}>{t('portal.signUp')}</button></p>
          ) : null}
          {active && panelMode === 'signup' && mode === 'signup' ? (
            <p className="orbit-auth-switch-copy">{t('auth.haveAccount')} <button type="button" className="orbit-auth-link orbit-auth-inline-link" onClick={() => resetAuthForm('signin')}>{t('portal.signIn')}</button></p>
          ) : null}
          <p className="orbit-auth-secure-note">{t('auth.securePortal')}</p>
        </div>
      </div>
    )
  }

  return (
    <OrbitAuthShell>
      <div className="orbit-auth-stage" dir={isRtl ? 'rtl' : 'ltr'}>
        <div className={`orbit-auth-card-shell ${adminOnly ? 'is-admin' : ''} ${isSignUp ? 'is-signup' : 'is-signin'}`}>
          {!adminOnly ? (
            <div className="orbit-auth-mobile-switch">
              <button type="button" className={`orbit-auth-mode-button ${mode !== 'signup' ? 'is-active' : ''}`} onClick={() => resetAuthForm('signin')} aria-pressed={mode !== 'signup'}>{t('portal.signIn')}</button>
              <button type="button" className={`orbit-auth-mode-button ${mode === 'signup' ? 'is-active' : ''}`} onClick={() => resetAuthForm('signup')} aria-pressed={mode === 'signup'}>{t('portal.signUp')}</button>
            </div>
          ) : null}
          <div className="orbit-auth-panels">
            {formPanel('signin')}
            {!adminOnly ? formPanel('signup') : null}
            {!adminOnly ? (
              <motion.div className="orbit-auth-overlay" initial={false} animate={{ x: isSignUp ? '0%' : (isRtl ? '-100%' : '100%') }} transition={panelTransition}>
                <div className="orbit-auth-overlay-inner">
                  <div className="orbit-auth-overlay-spheres" aria-hidden="true">
                    <OrbitSphere className="oa-sphere oa-sphere-a" size={220} delay={0} />
                    <OrbitSphere className="oa-sphere oa-sphere-b" size={120} delay={1.2} />
                    <div className="oa-orbit-dot oa-orbit-dot-a" />
                    <div className="oa-orbit-dot oa-orbit-dot-b" />
                  </div>
                  <div className="orbit-auth-overlay-content">
                    <div className="orbit-auth-overlay-brand">
                      <Logo className="size-11" />
                      <span className="orbit-auth-overlay-wordmark">{t('brand.name')}</span>
                    </div>
                    <p className="orbit-auth-overlay-eyebrow">{t('brand.tagline')}</p>
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.div key={isSignUp ? 'signup' : 'signin'} initial={{ opacity: 0, y: reduceMotion ? 0 : 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: reduceMotion ? 0 : -10 }} transition={fadeTransition}>
                        <h2 className="orbit-auth-overlay-title">{isSignUp ? t('auth.overlay.signUpTitle') : t('auth.overlay.signInTitle')}</h2>
                        <p className="orbit-auth-overlay-text">{isSignUp ? t('auth.overlay.signUpBody') : t('auth.overlay.signInBody')}</p>
                      </motion.div>
                    </AnimatePresence>
                    <button type="button" className="orbit-auth-overlay-cta" onClick={() => resetAuthForm(isSignUp ? 'signin' : 'signup')}>
                      {isSignUp ? t('portal.signIn') : t('portal.signUp')}
                    </button>
                  </div>
                </div>
              </motion.div>
            ) : null}
          </div>
          {adminOnly ? <p className="orbit-auth-admin-note">{t('admin.authHint')}</p> : null}
        </div>
        <p className="orbit-auth-legal-note"><Link to="/terms">{t('footer.terms')}</Link><span aria-hidden="true">·</span><Link to="/privacy">{t('footer.privacy')}</Link></p>
      </div>
    </OrbitAuthShell>
  )
}
