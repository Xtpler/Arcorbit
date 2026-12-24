import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowUpRight, Mail, MessageCircle, Send } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { z } from 'zod'

import { TurnstileField } from '@/components/security/turnstile-field'
import { InstagramIcon, LinkedInIcon } from '@/components/brand/social-icons'
import { Button } from '@/components/ui/button'
import { Container } from '@/components/ui/container'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { getProjectRequestFormTicket } from '@/lib/supabase/submissions'
import { supabase } from '@/lib/supabase/client'
import {
  CONTACT_EMAIL_FALLBACK,
  getEnabledSocialUrl,
  resolveSocialHref,
  useSiteContactSettings,
} from '@/lib/supabase/site-settings'
import { getFunctionErrorCode, messageKeyForFunctionError } from '@/lib/functions-error'

const schema = z.object({
  name: z.string().trim().min(2).max(120),
  contact: z.string().trim().min(3).max(254),
  subject: z.string().trim().min(2).max(160),
  message: z.string().trim().min(10).max(3000),
})

const LAST_KEY = 'arcorbit-contact-last-submit'

export function ContactPage() {
  const { t } = useTranslation()
  useDocumentTitle(t('contact.title'))
  const settings = useSiteContactSettings()
  const [values, setValues] = useState({ name: '', contact: '', subject: '', message: '' })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [submitError, setSubmitError] = useState('')
  const [success, setSuccess] = useState(false)
  const [turnstileToken, setTurnstileToken] = useState('')
  const [formTicket, setFormTicket] = useState('')
  const [captchaKey, setCaptchaKey] = useState(0)
  const [busy, setBusy] = useState(false)
  const startedAt = useRef(0)
  const turnstileConfigured = Boolean(import.meta.env.VITE_TURNSTILE_SITE_KEY?.trim())

  useEffect(() => { startedAt.current = Date.now() }, [])
  useEffect(() => {
    if (!turnstileConfigured) return undefined
    let active = true
    void getProjectRequestFormTicket()
      .then((ticket) => { if (active) setFormTicket(ticket) })
      .catch((error: unknown) => {
        void (async () => {
          const code = await getFunctionErrorCode(error)
          if (active) setSubmitError(t(messageKeyForFunctionError(code)))
        })()
      })
    return () => { active = false }
  }, [captchaKey, t, turnstileConfigured])

  const onToken = useCallback((token: string) => { setTurnstileToken(token); if (token) setSubmitError('') }, [])
  const onCaptchaError = useCallback(() => { setTurnstileToken(''); setFormTicket('') }, [])

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitError('')
    setErrors({})
    const honeypot = (new FormData(event.currentTarget).get('companyWebsite') as string | null) ?? ''
    if (honeypot.trim()) { setSuccess(true); return }
    if (Date.now() - startedAt.current < 3000) { setSubmitError(t('security.waitBeforeSubmit')); return }
    let last = 0
    try { last = Number(window.sessionStorage.getItem(LAST_KEY) ?? 0) } catch { last = 0 }
    if (Date.now() - last < 30_000) { setSubmitError(t('security.throttle')); return }
    const parsed = schema.safeParse(values)
    if (!parsed.success) {
      const next: Record<string, string> = {}
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? '')
        if (!next[key]) next[key] = t(`contact.validation.${key}`)
      }
      setErrors(next)
      return
    }
    if (!turnstileToken || !formTicket) { setSubmitError(t('security.turnstileFailed')); return }
    if (!navigator.onLine) { setSubmitError(t('security.networkError')); return }
    setBusy(true)
    try {
      const { error } = await supabase.functions.invoke('submit-contact-message', {
        body: {
          name: parsed.data.name,
          contact: parsed.data.contact,
          subject: parsed.data.subject,
          message: parsed.data.message,
          companyWebsite: honeypot,
          turnstileToken,
          formTicket,
        },
      })
      if (error) throw error
      try { window.sessionStorage.setItem(LAST_KEY, String(Date.now())) } catch {}
      setValues({ name: '', contact: '', subject: '', message: '' })
      setSuccess(true)
      toast.success(t('contact.successTitle'))
    } catch (error) {
      const code = await getFunctionErrorCode(error)
      const message = t(messageKeyForFunctionError(code))
      setSubmitError(message)
      toast.error(message)
    } finally {
      setBusy(false)
      setTurnstileToken('')
      setFormTicket('')
      setCaptchaKey((v) => v + 1)
    }
  }

  const email = settings.data?.email?.trim() || CONTACT_EMAIL_FALLBACK
  const socialLinks = settings.data?.socialLinks
  const whatsappRaw = socialLinks?.whatsapp
  const whatsappHref = whatsappRaw ? resolveSocialHref('whatsapp', whatsappRaw.url) : ''
  const whatsapp = whatsappRaw ? getEnabledSocialUrl({ ...whatsappRaw, url: whatsappHref }) ? whatsappHref : '' : ''
  const telegramRaw = socialLinks?.telegram
  const telegramHref = telegramRaw ? resolveSocialHref('telegram', telegramRaw.url) : ''
  const telegram = telegramRaw ? getEnabledSocialUrl({ ...telegramRaw, url: telegramHref }) ? telegramHref : '' : ''
  const instagram = getEnabledSocialUrl(socialLinks?.instagram)
  const linkedin = getEnabledSocialUrl(socialLinks?.linkedin)

  return (
    <section className="relative py-12 sm:py-16">
      <Container>
        <div className="mx-auto max-w-3xl">
          <h1 className="display-heading font-semibold">{t('contact.title')}</h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground">{t('contact.description')}</p>

          <div className="mt-6 flex flex-wrap gap-3">
            {whatsapp ? <Button asChild variant="secondary"><a href={whatsapp} target="_blank" rel="noreferrer"><MessageCircle aria-hidden="true" className="size-4" />WhatsApp</a></Button> : null}
            {email ? <Button asChild variant="secondary"><a href={`mailto:${email}`}><Mail aria-hidden="true" className="size-4" />{t('contact.emailButton')}</a></Button> : null}
            {telegram ? <Button asChild variant="secondary"><a href={telegram} target="_blank" rel="noreferrer"><Send aria-hidden="true" className="size-4" />Telegram</a></Button> : null}
            {instagram ? <Button asChild variant="secondary"><a href={instagram} target="_blank" rel="noreferrer"><InstagramIcon aria-hidden="true" className="size-4" />{t('contact.instagramButton')}</a></Button> : null}
            {linkedin ? <Button asChild variant="secondary"><a href={linkedin} target="_blank" rel="noreferrer"><LinkedInIcon aria-hidden="true" className="size-4" />{t('contact.linkedinButton')}</a></Button> : null}
          </div>

          <div className="mt-8 rounded-card border border-line bg-card p-5 sm:p-8">
            {success ? (
              <div role="status" className="py-6 text-center">
                <h2 className="text-2xl font-semibold">{t('contact.successTitle')}</h2>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{t('contact.successDescription')}</p>
                <div className="mt-6 flex flex-wrap justify-center gap-3">
                  <Button asChild><Link to="/start">{t('nav.startProject')}<ArrowUpRight className="size-4 rtl:-scale-x-100" /></Link></Button>
                  <Button type="button" variant="secondary" onClick={() => { setSuccess(false); startedAt.current = Date.now() }}>{t('contact.sendAnother')}</Button>
                </div>
              </div>
            ) : (
              <form onSubmit={onSubmit} noValidate className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block text-sm font-medium">
                    {t('contact.name')} *
                    <input value={values.name} onChange={(e) => setValues((c) => ({ ...c, name: e.target.value }))} className="mt-2 min-h-12 w-full rounded-button border border-line bg-background px-3 text-base" maxLength={120} aria-invalid={Boolean(errors.name)} />
                    {errors.name ? <span className="mt-1 block text-sm text-glow">{errors.name}</span> : null}
                  </label>
                  <label className="block text-sm font-medium">
                    {t('contact.contactField')} *
                    <input value={values.contact} onChange={(e) => setValues((c) => ({ ...c, contact: e.target.value }))} className="mt-2 min-h-12 w-full rounded-button border border-line bg-background px-3 text-base" maxLength={254} aria-invalid={Boolean(errors.contact)} />
                    {errors.contact ? <span className="mt-1 block text-sm text-glow">{errors.contact}</span> : null}
                  </label>
                </div>
                <label className="block text-sm font-medium">
                  {t('contact.subject')} *
                  <input value={values.subject} onChange={(e) => setValues((c) => ({ ...c, subject: e.target.value }))} className="mt-2 min-h-12 w-full rounded-button border border-line bg-background px-3 text-base" maxLength={160} aria-invalid={Boolean(errors.subject)} />
                  {errors.subject ? <span className="mt-1 block text-sm text-glow">{errors.subject}</span> : null}
                </label>
                <label className="block text-sm font-medium">
                  {t('contact.message')} *
                  <textarea value={values.message} onChange={(e) => setValues((c) => ({ ...c, message: e.target.value }))} rows={6} className="mt-2 w-full rounded-button border border-line bg-background px-3 py-3 text-base" maxLength={3000} aria-invalid={Boolean(errors.message)} />
                  {errors.message ? <span className="mt-1 block text-sm text-glow">{errors.message}</span> : null}
                </label>
                <div className="sr-only" aria-hidden="true">
                  <label htmlFor="contact-company-website">{t('security.companyWebsite')}</label>
                  <input id="contact-company-website" name="companyWebsite" tabIndex={-1} autoComplete="off" />
                </div>
                <TurnstileField key={captchaKey} onToken={onToken} onError={onCaptchaError} />
                {submitError ? <p role="alert" className="text-sm text-glow">{submitError}</p> : null}
                <div className="flex flex-wrap gap-3">
                  <Button type="submit" size="lg" disabled={busy || !turnstileToken}>{busy ? t('contact.sending') : t('contact.send')}</Button>
                  <Button asChild variant="secondary" size="lg"><Link to="/start">{t('nav.startProject')}<ArrowUpRight className="size-4 rtl:-scale-x-100" /></Link></Button>
                </div>
              </form>
            )}
          </div>
        </div>
      </Container>
    </section>
  )
}
