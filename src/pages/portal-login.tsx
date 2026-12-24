import { Eye, EyeOff } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { toast } from 'sonner'

import { PortalFrame } from '@/components/portal/portal-frame'
import { TurnstileField } from '@/components/security/turnstile-field'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/use-auth'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { supabase } from '@/lib/supabase/client'

type AuthMode = 'signin' | 'signup' | 'reset'
const AUTH_THROTTLE_KEY = 'arcorbit-auth-last-submit'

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
  const startedAt = useRef(0)
  const formRef = useRef<HTMLFormElement>(null)
  const onToken = useCallback((token: string) => {
    setTurnstileToken(token)
  }, [])
  const onCaptchaError = useCallback(() => {
    setTurnstileToken('')
  }, [])
  useEffect(() => {
    startedAt.current = Date.now()
  }, [])

  function resetAuthForm(nextMode: AuthMode) {
    formRef.current?.reset()
    setMode(nextMode)
    setMessage('')
    setError('')
    setPassword('')
    setShowPassword(false)
    setTurnstileToken('')
    setCaptchaKey((current) => current + 1)
    setBusy(false)
  }
  useDocumentTitle(t(adminOnly ? 'admin.loginTitle' : 'portal.dashboard'))

  if (!loading && user) {
    return (
      <Navigate
        to={getReturnPath(location.state, adminOnly ? '/admin' : '/portal')}
        replace
      />
    )
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) {
      return
    }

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
    if (
      !parsedEmail.success ||
      (mode === 'signup' && !parsedName.success) ||
      (mode !== 'reset' && !passwordSchema.safeParse(password).success)
    ) {
      setError(t('portal.invalidCredentials'))
      setBusy(false)
      return
    }
    if (!turnstileToken) {
      setError(t('security.turnstileFailed'))
      setBusy(false)
      return
    }
    if (honeypot) {
      setBusy(false)
      return
    }
    if (Date.now() - startedAt.current < 3000) {
      setError(t('security.waitBeforeSubmit'))
      setBusy(false)
      return
    }
    let lastSubmit = 0
    try {
      lastSubmit = Number(window.sessionStorage.getItem(AUTH_THROTTLE_KEY) ?? 0)
    } catch {
      lastSubmit = 0
    }
    if (Date.now() - lastSubmit < 30_000) {
      setError(t('security.throttle'))
      setBusy(false)
      return
    }
    try {
      window.sessionStorage.setItem(AUTH_THROTTLE_KEY, String(Date.now()))
    } catch {
      setError(t('portal.authError'))
      setBusy(false)
      return
    }

    let completed = false
    try {
      if (mode === 'reset') {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(
          email,
          {
            redirectTo: `${window.location.origin}/portal/reset-password`,
            captchaToken: turnstileToken,
          },
        )
        if (resetError) {
          setError(t('portal.authError'))
        } else {
          completed = true
          setMessage(t('portal.resetSent'))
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
          navigate(
            getReturnPath(location.state, adminOnly ? '/admin' : '/portal'),
            { replace: true },
          )
        }
      }
    } catch {
      setError(t('portal.authError'))
    } finally {
      setBusy(false)
      setTurnstileToken('')
      if (completed) setPassword('')
      setCaptchaKey((current) => current + 1)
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

  return (
    <PortalFrame>
      <section className="mx-auto max-w-lg rounded-card border border-line bg-card p-6 sm:p-9">
        <p className="text-sm font-semibold text-accent-text">
          {t(adminOnly ? 'admin.title' : 'portal.dashboard')}
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">
          {adminOnly
            ? t('admin.loginTitle')
            : mode === 'reset'
              ? t('portal.forgotPassword')
              : t('portal.signInTitle')}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          {t(adminOnly ? 'admin.loginDescription' : 'portal.signInDescription')}
        </p>
        {sessionError ? (
          <p role="alert" className="mt-4 rounded-button border border-glow/30 p-3 text-sm text-glow">
            {t('portal.authError')}
          </p>
        ) : null}

        {mode !== 'reset' && !adminOnly ? (
            <div className="mt-6 grid grid-cols-2 gap-2 rounded-button bg-background p-1">
              {(['signin', 'signup'] as const).map((nextMode) => (
                <button
                  key={nextMode}
                  type="button"
                  aria-pressed={mode === nextMode}
                  onClick={() => resetAuthForm(nextMode)}
                  className={`rounded-button px-3 py-2 text-sm font-medium ${mode === nextMode ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground'}`}
                >
                  {nextMode === 'signin' ? t('portal.signIn') : t('portal.signUp')}
                </button>
              ))}
            </div>
        ) : null}

        <form ref={formRef} className="mt-6 space-y-4" onSubmit={handleSubmit}>
          <div
            className="sr-only"
            aria-hidden="true"
          >
            <label htmlFor="auth-company-website">{t('security.companyWebsite')}</label>
            <input
              id="auth-company-website"
              name="companyWebsite"
              tabIndex={-1}
              autoComplete="off"
            />
          </div>
          {mode === 'signup' && !adminOnly ? (
            <label className="block text-sm font-medium">
              {t('portal.name')}
              <input
                name="name"
                autoComplete="name"
                maxLength={120}
                required
                className="mt-1.5 h-11 w-full rounded-button border border-line bg-background px-3 text-sm"
              />
            </label>
          ) : null}
          <label className="block text-sm font-medium">
            {t('portal.email')}
            <input
              type="email"
              name="email"
              autoComplete="email"
              maxLength={254}
              required
              dir="ltr"
              className="mt-1.5 h-11 w-full rounded-button border border-line bg-background px-3 text-sm"
            />
          </label>
          {mode !== 'reset' ? (
            <div className="block text-sm font-medium">
              <label htmlFor="portal-password">{t('portal.password')}</label>
              <div className="mt-1.5 flex h-11 rounded-button border border-line bg-background focus-within:ring-2 focus-within:ring-ring">
                <input
                  id="portal-password"
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  minLength={mode === 'signup' ? 10 : 1}
                  maxLength={128}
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
              {mode === 'signup' ? (
                <div className="mt-2" aria-live="polite">
                  <div className="h-1 overflow-hidden rounded-full bg-line">
                    <div className={`h-full transition-all ${password.length >= 14 ? 'w-full bg-cyan' : password.length >= 10 ? 'w-2/3 bg-gate-violet' : password.length >= 6 ? 'w-1/3 bg-glow' : 'w-0'}`} />
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {t(password.length >= 14 ? 'portal.passwordStrong' : password.length >= 10 ? 'portal.passwordGood' : 'portal.passwordWeak')}
                  </p>
                </div>
              ) : null}
            </div>
          ) : null}
          <TurnstileField key={captchaKey} onToken={onToken} onError={onCaptchaError} />

          {message ? (
            <p role="status" className="rounded-button border border-line p-3 text-sm text-cyan">
              {message}
            </p>
          ) : null}
          {error ? (
            <p role="alert" className="rounded-button border border-glow/30 p-3 text-sm text-glow">
              {error}
            </p>
          ) : null}

          <Button type="submit" className="w-full" disabled={busy || !turnstileToken}>
            {busy
              ? t('portal.sending')
              : mode === 'signin'
                ? t('portal.signIn')
                : mode === 'signup'
                  ? t('portal.signUp')
                  : t('portal.sendReset')}
          </Button>
        </form>

        {mode === 'signin' && !adminOnly ? (
          <button
            type="button"
            onClick={() => resetAuthForm('reset')}
            className="mt-4 text-sm text-accent-text underline-offset-4 hover:underline"
          >
            {t('portal.forgotPassword')}
          </button>
        ) : null}

        {mode !== 'reset' && !adminOnly ? (
          <>
            <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
              <span className="h-px flex-1 bg-line" />
              <span>{t('portal.or')}</span>
              <span className="h-px flex-1 bg-line" />
            </div>
            <Button
              type="button"
              variant="secondary"
              className="w-full"
              disabled={busy || !turnstileToken}
              onClick={() => void continueWithGoogle()}
            >
              {googleBusy ? t('portal.googleRedirecting') : t('portal.google')}
            </Button>
          </>
        ) : null}

        {mode === 'reset' ? (
          <button
            type="button"
            onClick={() => resetAuthForm('signin')}
            className="mt-5 text-sm text-accent-text underline-offset-4 hover:underline"
          >
            {t('portal.backToSignIn')}
          </button>
        ) : null}

        <Link
          to="/"
          className="mt-7 block text-center text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          {t('actions.backHome')}
        </Link>
      </section>
    </PortalFrame>
  )
}
