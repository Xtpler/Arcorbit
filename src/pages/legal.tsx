import { Printer } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { TurnstileField } from '@/components/security/turnstile-field'
import { Button } from '@/components/ui/button'
import { Container } from '@/components/ui/container'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { LEGAL_LAST_UPDATED } from '@/lib/site'
import { supabase } from '@/lib/supabase/client'
import { getProjectRequestFormTicket } from '@/lib/supabase/submissions'
import { getFunctionErrorCode, messageKeyForFunctionError } from '@/lib/functions-error'

type LegalDocument = 'privacy' | 'terms'

const sectionKeys = {
  privacy: [
    'information',
    'use',
    'legalBasis',
    'sharing',
    'storage',
    'retention',
    'security',
    'rights',
    'transfers',
    'children',
    'changes',
    'previews',
    'contact',
  ],
  terms: [
    'acceptance',
    'previews',
    'services',
    'start',
    'scope',
    'payments',
    'client',
    'timelines',
    'revisions',
    'ip',
    'confidentiality',
    'thirdParty',
    'delivery',
    'warranty',
    'liability',
    'termination',
    'acceptableUse',
    'law',
    'contact',
  ],
} as const

interface LegalPageProps {
  document: LegalDocument
}

export function LegalPage({ document }: LegalPageProps) {
  const { t, i18n } = useTranslation()
  const [open, setOpen] = useState(false)
  const [requesting, setRequesting] = useState(false)
  const [requestError, setRequestError] = useState('')
  const [turnstileToken, setTurnstileToken] = useState('')
  const [formTicket, setFormTicket] = useState('')
  const [captchaKey, setCaptchaKey] = useState(0)
  const startedAt = useRef(0)
  const [form, setForm] = useState({
    name: '',
    email: '',
    requestType: 'access',
    details: '',
    companyWebsite: '',
  })
  const title = t(`legal.${document}.title`)
  useDocumentTitle(title, t(`seo.descriptions.${document}`))
  const turnstileConfigured = Boolean(import.meta.env.VITE_TURNSTILE_SITE_KEY?.trim())

  useEffect(() => { startedAt.current = Date.now() }, [])
  useEffect(() => {
    if (document !== 'privacy' || !turnstileConfigured) return undefined
    let active = true
    void getProjectRequestFormTicket()
      .then((ticket) => { if (active) setFormTicket(ticket) })
      .catch((error: unknown) => {
        void (async () => {
          const code = await getFunctionErrorCode(error)
          if (active) setRequestError(t(messageKeyForFunctionError(code)))
        })()
      })
    return () => { active = false }
  }, [captchaKey, document, t, turnstileConfigured])

  const onToken = useCallback((token: string) => { setTurnstileToken(token); if (token) setRequestError('') }, [])
  const onCaptchaError = useCallback(() => { setTurnstileToken(''); setFormTicket('') }, [])

  const sections = sectionKeys[document]
  const readingMinutes = useMemo(() => {
    const text = sections
      .map(
        (key) =>
          `${t(`legal.${document}.sections.${key}.title`)} ${t(`legal.${document}.sections.${key}.body`)}`,
      )
      .join(' ')
    const words = text.trim().split(/\s+/).filter(Boolean).length
    return Math.max(2, Math.round(words / 180))
  }, [document, sections, t])

  const lastUpdated = new Intl.DateTimeFormat(
    i18n.resolvedLanguage === 'ar' ? 'ar' : 'en',
    { year: 'numeric', month: 'long', day: 'numeric' },
  ).format(new Date(`${LEGAL_LAST_UPDATED}T00:00:00Z`))

  async function submitPrivacyRequest(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (requesting) return
    setRequestError('')
    if (form.companyWebsite.trim()) {
      setForm({ name: '', email: '', requestType: 'access', details: '', companyWebsite: '' })
      toast.success(t('legal.privacyRequest.success'))
      return
    }
    if (Date.now() - startedAt.current < 3000) { setRequestError(t('security.waitBeforeSubmit')); return }
    if (!turnstileToken || !formTicket) { setRequestError(t('security.turnstileFailed')); return }
    if (!navigator.onLine) { setRequestError(t('security.networkError')); return }
    setRequesting(true)
    try {
      const { error } = await supabase.functions.invoke('submit-privacy-request', {
        body: {
          name: form.name.trim(),
          email: form.email.trim(),
          requestType: form.requestType,
          details: form.details.trim(),
          companyWebsite: form.companyWebsite,
          turnstileToken,
          formTicket,
        },
      })
      if (error) throw error
      setForm({ name: '', email: '', requestType: 'access', details: '', companyWebsite: '' })
      toast.success(t('legal.privacyRequest.success'))
      startedAt.current = Date.now()
    } catch (error) {
      const code = await getFunctionErrorCode(error)
      const message = t(messageKeyForFunctionError(code))
      setRequestError(message)
      toast.error(message)
    } finally {
      setRequesting(false)
      setTurnstileToken('')
      setFormTicket('')
      setCaptchaKey((v) => v + 1)
    }
  }

  return (
    <section className="relative py-12 sm:py-16 print:py-0">
      <Container className="max-w-6xl print:max-w-none print:px-0">
        <div className="rounded-card border border-line bg-card p-4 text-sm text-muted-foreground print:hidden">
          {t('legal.banner')}
        </div>

        <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-3xl">
            <p className="text-sm font-semibold text-accent-text">
              {t('brand.studio')}
            </p>
            <h1 className="display-heading mt-3 font-semibold">{title}</h1>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground sm:text-base">
              {t(`legal.${document}.intro`)}
            </p>
            <p className="mt-4 text-xs text-muted-foreground">
              {t('legal.lastUpdated', { date: lastUpdated })} ·{' '}
              {t('legal.readingTime', { minutes: readingMinutes })}
            </p>
          </div>
          <Button
            type="button"
            variant="secondary"
            className="print:hidden"
            onClick={() => window.print()}
          >
            <Printer aria-hidden="true" className="size-4" />
            {t('legal.downloadPdf')}
          </Button>
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-[260px_minmax(0,1fr)]">
          <aside className="print:hidden lg:sticky lg:top-24 lg:self-start">
            <div className="rounded-card border border-line bg-card p-4">
              <button
                type="button"
                className="flex w-full items-center justify-between text-sm font-medium lg:cursor-default"
                aria-expanded={open}
                aria-controls="legal-toc"
                onClick={() => setOpen((value) => !value)}
              >
                {t('legal.onThisPage')}
                <span className="text-muted-foreground lg:hidden">{open ? '−' : '+'}</span>
              </button>
              <nav
                id="legal-toc"
                aria-label={t('legal.onThisPage')}
                className={`${open ? 'mt-4 block' : 'hidden'} lg:mt-4 lg:block`}
              >
                <ol className="space-y-2 text-sm">
                  {sections.map((key, index) => (
                    <li key={key}>
                      <a
                        href={`#${key}`}
                        className="text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        onClick={() => setOpen(false)}
                      >
                        {index + 1}. {t(`legal.${document}.sections.${key}.title`)}
                      </a>
                    </li>
                  ))}
                </ol>
              </nav>
            </div>
          </aside>

          <div className="space-y-5">
            {sections.map((key, index) => (
              <section
                key={key}
                id={key}
                className="scroll-mt-28 rounded-card border border-line bg-card p-5 sm:p-6 print:border-0 print:p-0"
              >
                <h2 className="text-lg font-semibold">
                  <span className="me-2 text-accent-text">{index + 1}.</span>
                  {t(`legal.${document}.sections.${key}.title`)}
                </h2>
                <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-muted-foreground sm:text-base">
                  {t(`legal.${document}.sections.${key}.body`)}
                </p>
              </section>
            ))}

            {document === 'privacy' ? (
              <section className="rounded-card border border-line bg-card p-5 sm:p-6 print:hidden">
                <h2 className="text-lg font-semibold">{t('legal.privacyRequest.title')}</h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  {t('legal.privacyRequest.description')}
                </p>
                <form className="mt-5 grid gap-4 sm:grid-cols-2" onSubmit={submitPrivacyRequest}>
                  <label className="grid gap-2 text-sm">
                    <span>{t('legal.privacyRequest.name')}</span>
                    <input
                      required
                      maxLength={120}
                      value={form.name}
                      onChange={(e) => setForm((c) => ({ ...c, name: e.target.value }))}
                      className="min-h-11 rounded-button border border-line bg-background px-3"
                      autoComplete="name"
                    />
                  </label>
                  <label className="grid gap-2 text-sm">
                    <span>{t('legal.privacyRequest.email')}</span>
                    <input
                      required
                      type="email"
                      maxLength={254}
                      value={form.email}
                      onChange={(e) => setForm((c) => ({ ...c, email: e.target.value }))}
                      className="min-h-11 rounded-button border border-line bg-background px-3"
                      autoComplete="email"
                    />
                  </label>
                  <label className="grid gap-2 text-sm sm:col-span-2">
                    <span>{t('legal.privacyRequest.type')}</span>
                    <select
                      value={form.requestType}
                      onChange={(e) => setForm((c) => ({ ...c, requestType: e.target.value }))}
                      className="min-h-11 rounded-button border border-line bg-background px-3"
                    >
                      {(['access', 'correction', 'deletion', 'consent', 'other'] as const).map((v) => (
                        <option key={v} value={v}>{t(`legal.privacyRequest.types.${v}`)}</option>
                      ))}
                    </select>
                  </label>
                  <label className="grid gap-2 text-sm sm:col-span-2">
                    <span>{t('legal.privacyRequest.message')}</span>
                    <textarea
                      required
                      maxLength={2000}
                      rows={5}
                      value={form.details}
                      onChange={(e) => setForm((c) => ({ ...c, details: e.target.value }))}
                      className="rounded-button border border-line bg-background px-3 py-2"
                    />
                  </label>
                  <div className="sr-only" aria-hidden="true">
                    <label htmlFor="privacy-company-website">{t('security.companyWebsite')}</label>
                    <input id="privacy-company-website" name="companyWebsite" tabIndex={-1} autoComplete="off" value={form.companyWebsite} onChange={(e) => setForm((c) => ({ ...c, companyWebsite: e.target.value }))} />
                  </div>
                  <div className="sm:col-span-2">
                    <TurnstileField key={captchaKey} onToken={onToken} onError={onCaptchaError} />
                    {requestError ? <p role="alert" className="mt-2 text-sm text-glow">{requestError}</p> : null}
                  </div>
                  <div className="sm:col-span-2">
                    <Button type="submit" disabled={requesting || !turnstileToken}>
                      {requesting ? t('legal.privacyRequest.sending') : t('legal.privacyRequest.submit')}
                    </Button>
                  </div>
                </form>
              </section>
            ) : null}

            <p className="border-t border-line pt-5 text-sm text-muted-foreground print:border-0">
              {t('legal.lastUpdated', { date: lastUpdated })}
            </p>
          </div>
        </div>
      </Container>
    </section>
  )
}
