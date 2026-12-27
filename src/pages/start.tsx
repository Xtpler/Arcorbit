import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react'
import { ArrowLeft, ArrowRight, ArrowUpRight, Check, Upload } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'

import { formatShortDate } from '@/lib/format'
import { Button } from '@/components/ui/button'
import { TurnstileField } from '@/components/security/turnstile-field'
import { Container } from '@/components/ui/container'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { useLanguage } from '@/hooks/use-language'
import {
  backendStacks,
  databaseStacks,
  emptyProjectBrief,
  frontendStacks,
  mobileStacks,
  projectBriefDraftSchema,
  projectBriefSchema,
  projectFeatures,
  projectTypes,
  scopeModules,
  type ProjectBriefValues,
} from '@/lib/project-brief'
import {
  getProjectRequestFormTicket,
  submitProjectRequest,
} from '@/lib/supabase/submissions'
import { TERMS_VERSION } from '@/lib/site'
import { getFunctionErrorCode, messageKeyForFunctionError } from '@/lib/functions-error'

const DRAFT_KEY = 'arcorbit-project-brief-v1'
const STEPS = ['project', 'scope', 'technology', 'timeline', 'details', 'contact'] as const
const STEP_FIELD_KEYS = {
  project: 'service',
  scope: 'scope',
  technology: 'tech_choice',
  timeline: 'timeline',
  details: 'details',
  contact: 'contact',
} as const
const FILE_LIMIT = 10 * 1024 * 1024
const FILE_TYPES: Record<string, string[]> = {
  pdf: ['application/pdf'],
  png: ['image/png'],
  jpg: ['image/jpeg'],
  jpeg: ['image/jpeg'],
  webp: ['image/webp'],
  zip: ['application/zip', 'application/x-zip-compressed'],
}
const CLIENT_THROTTLE_MS = 30_000
const LAST_SUBMIT_KEY = 'arcorbit-project-request-last-submit'
const PREVIEW_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

interface StartPageProps {
  portalMode?: boolean
}

function readDraft(): ProjectBriefValues {
  if (typeof window === 'undefined') return emptyProjectBrief

  try {
    const stored = window.localStorage.getItem(DRAFT_KEY)
    if (!stored) return emptyProjectBrief
    const parsed: unknown = JSON.parse(stored)
    const result = projectBriefDraftSchema.safeParse(parsed)
    if (!result.success) {
      return emptyProjectBrief
    }

    return {
      ...emptyProjectBrief,
      ...result.data,
      scope: { ...emptyProjectBrief.scope, ...result.data.scope },
      tech_choice: { ...emptyProjectBrief.tech_choice, ...result.data.tech_choice },
      timeline: { ...emptyProjectBrief.timeline, ...result.data.timeline },
      details: { ...emptyProjectBrief.details, ...result.data.details },
      contact: { ...emptyProjectBrief.contact, ...result.data.contact },
    }
  } catch (error) {
    void error
    return emptyProjectBrief
  }
}

function readInitialBrief(searchParams: URLSearchParams): ProjectBriefValues {
  const draft = readDraft()
  const service = projectTypes.find((type) => type === searchParams.get('service')) ?? ''
  const idea = searchParams.get('idea')
  const previewParam = searchParams.get('preview')?.trim() ?? ''
  const previewId = PREVIEW_ID_PATTERN.test(previewParam) ? previewParam : ''

  return {
    ...draft,
    service: draft.service || service,
    details: {
      ...draft.details,
      description: idea ? idea.slice(0, 5000) : draft.details.description,
      previewId: searchParams.has('preview') ? previewId : draft.details.previewId,
    },
  }
}

function fieldInputClass(): string {
  return 'mt-2 min-h-12 w-full rounded-button border border-line bg-background px-3 text-base text-foreground outline-none transition focus-visible:ring-2 focus-visible:ring-ring'
}

function StepChoices({
  label,
  options,
  value,
  onChange,
  columns = 2,
}: {
  label: string
  options: readonly string[]
  value: string
  onChange: (value: string) => void
  columns?: 2 | 3
}) {
  const { t } = useTranslation()
  return (
    <fieldset>
      <legend className="text-base font-semibold">{label}</legend>
      <div className={`mt-4 grid gap-3 ${columns === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
        {options.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={value === option}
            onClick={() => onChange(option)}
            className={`flex min-h-14 items-center justify-between rounded-card border px-4 py-3 text-start text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              value === option
                ? 'border-violet-500 bg-primary/10 text-foreground'
                : 'border-line bg-card text-foreground hover:border-line-strong'
            }`}
          >
            <span>{t(`start.options.${option}`)}</span>
            {value === option ? <Check aria-hidden="true" className="size-4 text-accent-text" /> : null}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

export function StartPage({ portalMode = false }: StartPageProps) {
  const { t } = useTranslation()
  const { language } = useLanguage()
  const [searchParams] = useSearchParams()
  const [brief, setBrief] = useState<ProjectBriefValues>(() => readInitialBrief(searchParams))
  const [step, setStep] = useState(0)
  const [stepError, setStepError] = useState('')
  const [submitError, setSubmitError] = useState('')
  const [fileError, setFileError] = useState('')
  const [turnstileToken, setTurnstileToken] = useState('')
  const [formTicket, setFormTicket] = useState('')
  const [captchaKey, setCaptchaKey] = useState(0)
  const turnstileConfigured = Boolean(import.meta.env.VITE_TURNSTILE_SITE_KEY?.trim())
  const [file, setFile] = useState<File | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [reference, setReference] = useState('')
  const [consentAccepted, setConsentAccepted] = useState(false)
  const startedAt = useRef(0)
  const lastSubmitAt = useRef(0)

  const handleTurnstileToken = useCallback((token: string) => {
    setTurnstileToken(token)
  }, [])
  const handleTurnstileError = useCallback(() => {
    setTurnstileToken('')
  }, [])

  useDocumentTitle(t('start.title'))

  useEffect(() => {
    if (startedAt.current === 0) startedAt.current = Date.now()
    if (!turnstileConfigured) return undefined
    let active = true
    void getProjectRequestFormTicket()
      .then((ticket) => {
        if (active) setFormTicket(ticket)
      })
      .catch((error: unknown) => {
        void (async () => {
          const code = await getFunctionErrorCode(error)
          if (active) setSubmitError(t(messageKeyForFunctionError(code)))
        })()
      })
    return () => {
      active = false
    }
  }, [captchaKey, t, turnstileConfigured])

  useEffect(() => {
    if (reference) return
    try {
      window.localStorage.setItem(DRAFT_KEY, JSON.stringify(brief))
    } catch (error) {
      console.error('Could not save the project brief draft.', error)
    }
  }, [brief, reference])

  function updateBrief<K extends keyof ProjectBriefValues>(
    key: K,
    value: ProjectBriefValues[K],
  ) {
    setBrief((current) => ({ ...current, [key]: value }))
    setStepError('')
    setSubmitError('')
  }

  function toggleSelection(
    group: 'pages' | 'features',
    value: typeof scopeModules[number] | typeof projectFeatures[number],
  ) {
    const currentValues = brief.scope[group] as string[]
    const nextValues = currentValues.includes(value)
      ? currentValues.filter((item) => item !== value)
      : [...currentValues, value]

    setBrief((current) => ({
      ...current,
      scope: { ...current.scope, [group]: nextValues },
    }))
    setStepError('')
  }

  function validateCurrentStep(): boolean {
    const result = projectBriefSchema.safeParse(brief)
    if (result.success) {
      setStepError('')
      return true
    }

    const currentKey = STEPS[step]
    const fieldKey = STEP_FIELD_KEYS[currentKey]
    const hasCurrentIssue = result.error.issues.some((issue) => issue.path[0] === fieldKey)
    if (hasCurrentIssue) {
      setStepError(t(`start.validation.${currentKey}`))
      return false
    }

    setStepError('')
    return true
  }

  async function submitBrief() {
    setSubmitError('')
    if (!consentAccepted) {
      setSubmitError(t('start.consentError'))
      return
    }
    if (Date.now() - startedAt.current < 3000) {
      setSubmitError(t('security.waitBeforeSubmit'))
      return
    }
    if (!turnstileToken) return
    if (!formTicket) {
      setSubmitError(t('security.turnstileFailed'))
      return
    }
    let storedLastSubmit = 0
    try {
      storedLastSubmit = Number(window.sessionStorage.getItem(LAST_SUBMIT_KEY) ?? 0)
    } catch {
      storedLastSubmit = 0
    }
    const lastSubmitTime = Math.max(lastSubmitAt.current, storedLastSubmit)
    if (Date.now() - lastSubmitTime < CLIENT_THROTTLE_MS) {
      setSubmitError(t('security.throttle'))
      return
    }
    const result = projectBriefSchema.safeParse(brief)
    if (!result.success) {
      const invalidStep = STEPS.findIndex((key) =>
        result.error.issues.some((issue) => issue.path[0] === STEP_FIELD_KEYS[key]),
      )
      setStep(Math.max(0, invalidStep))
      setStepError(t(`start.validation.${STEPS[Math.max(0, invalidStep)]}`))
      return
    }

    const references = result.data.details.references
      .split(/\r?\n/)
      .map((value) => value.trim())
      .filter(Boolean)
    const form = new FormData()
    form.set('name', result.data.contact.name)
    form.set('email', result.data.contact.email)
    form.set('whatsapp', result.data.contact.whatsapp)
    form.set('telegram', result.data.contact.telegram)
    form.set('phone', '')
    form.set('service', result.data.service)
    form.set('features', JSON.stringify(result.data.scope.features))
    form.set('scope', JSON.stringify(result.data.scope))
    form.set('tech_choice', JSON.stringify(result.data.tech_choice))
    form.set('timeline', JSON.stringify(result.data.timeline))
    form.set('details', JSON.stringify({
      ...result.data.details,
      references,
    }))
    form.set('budget', result.data.details.budget === 'unspecified' ? '' : result.data.details.budget)
    form.set('consultation', result.data.consultation ? 'true' : 'false')
    form.set('companyWebsite', '')
    form.set('turnstileToken', turnstileToken)
    form.set('formTicket', formTicket)
    form.set('termsVersion', TERMS_VERSION)
    form.set('consentAt', new Date().toISOString())
    if (file) form.set('file', file)

    lastSubmitAt.current = Date.now()
    try {
      window.sessionStorage.setItem(LAST_SUBMIT_KEY, String(lastSubmitAt.current))
    } catch {
      lastSubmitAt.current = Date.now()
    }
    setIsSubmitting(true)
    try {
      const requestReference = await submitProjectRequest(form)
      setReference(requestReference)
      setBrief(emptyProjectBrief)
      setFile(null)
      setConsentAccepted(false)
      toast.success(t('notifications.requestSent', { reference: requestReference }))
      try {
        window.localStorage.removeItem(DRAFT_KEY)
      } catch (error) {
        void error
      }
    } catch (error) {
      const code = await getFunctionErrorCode(error)
      const message = code === 'invalid_input' ? t('start.submitError') : t(messageKeyForFunctionError(code))
      setSubmitError(message)
      toast.error(message)
    } finally {
      setIsSubmitting(false)
      setTurnstileToken('')
      setFormTicket('')
      setCaptchaKey((current) => current + 1)
    }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0] ?? null
    setFileError('')
    if (!selected) {
      setFile(null)
      return
    }
    if (selected.size > FILE_LIMIT) {
      setFile(null)
      setFileError(t('start.fileSize'))
      event.target.value = ''
      return
    }
    const extension = selected.name.split('.').pop()?.toLowerCase() ?? ''
    if (
      !['pdf', 'png', 'jpg', 'jpeg', 'webp', 'zip'].includes(extension) ||
      !FILE_TYPES[extension]?.includes(selected.type)
    ) {
      setFile(null)
      setFileError(t('start.fileType'))
      event.target.value = ''
      return
    }
    setFile(selected)
  }

  const stepKey = STEPS[step]
  const progress = reference ? 100 : ((step + 1) / STEPS.length) * 100
  const dateFormatter = { format: (value: string | number | Date) => formatShortDate(value, language === 'ar' ? 'ar' : 'en') }

  return (
    <section className="py-12 sm:py-16">
      <Container>
        {reference ? (
          <div className="mx-auto max-w-3xl rounded-card border border-line bg-card p-6 sm:p-10">
            <span className="inline-flex size-12 items-center justify-center rounded-full bg-primary/10 text-accent-text">
              <Check aria-hidden="true" className="size-6" />
            </span>
            <h1 className="mt-5 text-3xl font-semibold tracking-tight sm:text-4xl">
              {t('start.successTitle')}
            </h1>
            <p className="mt-3 text-muted-foreground">{t('start.successDescription')}</p>
            <p className="mt-5 rounded-button border border-line bg-background p-4">
              <span className="block text-sm text-muted-foreground">{t('start.reference')}</span>
              <strong className="selectable mt-1 block font-mono text-lg" dir="ltr">{reference}</strong>
            </p>
            <h2 className="mt-8 text-xl font-semibold">{t('start.nextTitle')}</h2>
            <ol className="mt-4 grid gap-3 sm:grid-cols-2">
              {(['review', 'call', 'proposal', 'kickoff'] as const).map((nextStep, index) => (
                <li key={nextStep} className="rounded-button border border-line p-4">
                  <span className="text-sm font-semibold text-accent-text">{String(index + 1).padStart(2, '0')}</span>
                  <h3 className="mt-2 font-semibold">{t(`projectProcess.steps.${nextStep}.title`)}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                    {t(`projectProcess.steps.${nextStep}.description`)}
                  </p>
                </li>
              ))}
            </ol>
            <p className="mt-6 font-medium text-accent-text">{t('projectProcess.priceNote')}</p>
            <Button asChild size="lg" className="mt-7">
              <Link to={portalMode ? '/portal' : '/'}>
                {portalMode ? t('portal.dashboard') : t('actions.backHome')}
                <ArrowUpRight aria-hidden="true" className="size-4 rtl:-scale-x-100" />
              </Link>
            </Button>
          </div>
        ) : (
          <>
            <div className="max-w-3xl">
              <p className="text-sm font-medium text-accent-text">{t('start.eyebrow')}</p>
              <h1 className="display-heading mt-3 font-semibold">
                {t('start.title')}
              </h1>
              <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground">
                {t('start.description')}
              </p>
            </div>

            <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-8">
              <div className="min-w-0 rounded-card border border-line bg-card p-5 sm:p-8">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-medium text-muted-foreground">
                    {t('start.step', { current: step + 1, total: STEPS.length })}
                  </p>
                  <p className="text-sm font-medium">{t(`start.steps.${stepKey}`)}</p>
                </div>
                <div
                  className="mt-3 h-2 overflow-hidden rounded-full bg-background"
                  role="progressbar"
                  aria-label={t('start.progress')}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(progress)}
                >
                  <div
                    className="h-full rounded-full bg-primary transition-[width] duration-300"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <p className="mt-3 text-sm text-muted-foreground" aria-live="polite">
                  {t('start.draftSaved')}
                </p>
                {brief.details.previewId ? (
                  <p className="mt-2 rounded-button border border-line bg-background p-3 text-sm leading-relaxed text-muted-foreground">
                    {t('start.previewAttached')}
                  </p>
                ) : null}

                <div className="mt-7">
                  {step === 0 ? (
                    <fieldset>
                      <legend className="text-xl font-semibold">{t('start.projectTypeTitle')}</legend>
                      <p className="mt-2 text-sm text-muted-foreground">{t('start.projectTypeHint')}</p>
                      <div className="mt-4 grid gap-3 sm:grid-cols-2">
                        {projectTypes.map((type) => (
                          <button
                            key={type}
                            type="button"
                            aria-pressed={brief.service === type}
                            onClick={() => updateBrief('service', type)}
                            className={`flex min-h-16 items-center justify-between rounded-card border px-4 py-3 text-start font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                              brief.service === type
                                ? 'border-violet-500 bg-primary/10'
                                : 'border-line bg-background hover:border-line-strong'
                            }`}
                          >
                            {t(`start.projectTypes.${type}`)}
                            {brief.service === type ? <Check aria-hidden="true" className="size-4 text-accent-text" /> : null}
                          </button>
                        ))}
                      </div>
                    </fieldset>
                  ) : null}

                  {step === 1 ? (
                    <div className="space-y-8">
                      <fieldset>
                        <legend className="text-xl font-semibold">{t('start.scopeTitle')}</legend>
                        <p className="mt-2 text-sm text-muted-foreground">{t('start.scopeHint')}</p>
                        <div className="mt-4 grid gap-2 sm:grid-cols-2">
                          {scopeModules.map((module) => (
                            <label key={module} className="flex min-h-14 cursor-pointer items-center gap-3 rounded-button border border-line bg-background px-4 py-3 text-sm hover:border-line-strong">
                              <input
                                type="checkbox"
                                checked={brief.scope.pages.includes(module)}
                                onChange={() => toggleSelection('pages', module)}
                                className="size-4 accent-violet-500"
                              />
                              {t(`start.modules.${module}`)}
                            </label>
                          ))}
                        </div>
                      </fieldset>
                      <fieldset>
                        <legend className="text-base font-semibold">{t('start.featuresTitle')}</legend>
                        <div className="mt-4 grid gap-2 sm:grid-cols-2">
                          {projectFeatures.map((feature) => (
                            <label key={feature} className="flex min-h-14 cursor-pointer items-center gap-3 rounded-button border border-line bg-background px-4 py-3 text-sm hover:border-line-strong">
                              <input
                                type="checkbox"
                                checked={brief.scope.features.includes(feature)}
                                onChange={() => toggleSelection('features', feature)}
                                className="size-4 accent-violet-500"
                              />
                              {t(`start.features.${feature}`)}
                            </label>
                          ))}
                        </div>
                      </fieldset>
                      <div className="grid gap-5 sm:grid-cols-2">
                        <label className="block text-sm font-medium">
                          {t('start.expectedUsers')}
                          <select
                            value={brief.scope.expectedUsers}
                            onChange={(event) => updateBrief('scope', { ...brief.scope, expectedUsers: event.target.value as ProjectBriefValues['scope']['expectedUsers'] })}
                            className={fieldInputClass()}
                          >
                            {(['unknown', 'small', 'medium', 'large'] as const).map((option) => (
                              <option key={option} value={option}>{t(`start.options.users.${option}`)}</option>
                            ))}
                          </select>
                        </label>
                        <StepChoices
                          label={t('start.projectStage')}
                          options={['new', 'existing']}
                          value={brief.scope.projectStage}
                          onChange={(value) => updateBrief('scope', { ...brief.scope, projectStage: value as ProjectBriefValues['scope']['projectStage'] })}
                        />
                      </div>
                    </div>
                  ) : null}

                  {step === 2 ? (
                    <div className="space-y-7">
                      <StepChoices
                        label={t('start.technologyMode')}
                        options={['recommend', 'specified']}
                        value={brief.tech_choice.mode}
                        onChange={(value) => updateBrief('tech_choice', { ...brief.tech_choice, mode: value as ProjectBriefValues['tech_choice']['mode'] })}
                      />
                      {brief.tech_choice.mode === 'specified' ? (
                        <div className="grid gap-5 sm:grid-cols-2">
                          <StackSelect
                            label={t('start.frontend')}
                            value={brief.tech_choice.frontend}
                            options={frontendStacks}
                            onChange={(value) => updateBrief('tech_choice', { ...brief.tech_choice, frontend: value as ProjectBriefValues['tech_choice']['frontend'] })}
                          />
                          <StackSelect
                            label={t('start.backend')}
                            value={brief.tech_choice.backend}
                            options={backendStacks}
                            onChange={(value) => updateBrief('tech_choice', { ...brief.tech_choice, backend: value as ProjectBriefValues['tech_choice']['backend'] })}
                          />
                          <StackSelect
                            label={t('start.database')}
                            value={brief.tech_choice.database}
                            options={databaseStacks}
                            onChange={(value) => updateBrief('tech_choice', { ...brief.tech_choice, database: value as ProjectBriefValues['tech_choice']['database'] })}
                          />
                          <StackSelect
                            label={t('start.mobileStack')}
                            value={brief.tech_choice.mobile}
                            options={mobileStacks}
                            onChange={(value) => updateBrief('tech_choice', { ...brief.tech_choice, mobile: value as ProjectBriefValues['tech_choice']['mobile'] })}
                          />
                        </div>
                      ) : (
                        <p className="rounded-button border border-line bg-background p-4 text-sm leading-relaxed text-muted-foreground">
                          {t('start.recommendHint')}
                        </p>
                      )}
                    </div>
                  ) : null}

                  {step === 3 ? (
                    <div className="space-y-7">
                      <label className="block text-sm font-medium">
                        {t('start.targetDate')}
                        <input
                          type="date"
                          value={brief.timeline.targetDate}
                          onChange={(event) => updateBrief('timeline', { ...brief.timeline, targetDate: event.target.value })}
                          className={`${fieldInputClass()} max-w-sm`}
                          dir="ltr"
                        />
                      </label>
                      <StepChoices
                        label={t('start.timelineFlexibility')}
                        options={['flexible', 'fixed']}
                        value={brief.timeline.flexibility}
                        onChange={(value) => updateBrief('timeline', { ...brief.timeline, flexibility: value as ProjectBriefValues['timeline']['flexibility'] })}
                      />
                      <StepChoices
                        label={t('start.deliveryPlan')}
                        options={['mvp', 'full']}
                        value={brief.timeline.deliveryPlan}
                        onChange={(value) => updateBrief('timeline', { ...brief.timeline, deliveryPlan: value as ProjectBriefValues['timeline']['deliveryPlan'] })}
                      />
                    </div>
                  ) : null}

                  {step === 4 ? (
                    <div className="space-y-5">
                      <div className="grid gap-4 sm:grid-cols-2">
                        <label className="block text-sm font-medium">
                          {t('start.projectName')} *
                          <input
                            value={brief.details.projectName}
                            onChange={(event) => updateBrief('details', { ...brief.details, projectName: event.target.value })}
                            maxLength={120}
                            placeholder={t('start.projectNamePlaceholder')}
                            className={fieldInputClass()}
                          />
                        </label>
                        <label className="block text-sm font-medium">
                          {t('start.businessType')} *
                          <input
                            value={brief.details.businessType}
                            onChange={(event) => updateBrief('details', { ...brief.details, businessType: event.target.value })}
                            maxLength={120}
                            placeholder={t('start.businessTypePlaceholder')}
                            className={fieldInputClass()}
                          />
                        </label>
                      </div>
                      <label className="block text-base font-semibold" htmlFor="brief-description">
                        {t('start.descriptionField')}
                        <textarea
                          id="brief-description"
                          value={brief.details.description}
                          onChange={(event) => updateBrief('details', { ...brief.details, description: event.target.value })}
                          maxLength={5000}
                          rows={7}
                          className={`${fieldInputClass()} min-h-40 resize-y py-3`}
                        />
                      </label>
                      <label className="block text-sm font-medium" htmlFor="brief-references">
                        {t('start.references')}
                        <textarea
                          id="brief-references"
                          value={brief.details.references}
                          onChange={(event) => updateBrief('details', { ...brief.details, references: event.target.value })}
                          maxLength={1800}
                          rows={3}
                          dir="ltr"
                          className={`${fieldInputClass()} resize-y py-3 text-start`}
                        />
                        <span className="mt-1 block text-sm font-normal text-muted-foreground">{t('start.referencesHint')}</span>
                      </label>
                      <div>
                        <label htmlFor="brief-file" className="flex min-h-14 cursor-pointer items-center gap-3 rounded-button border border-line bg-background px-4 py-3 text-sm font-medium hover:border-line-strong focus-within:ring-2 focus-within:ring-ring">
                          <Upload aria-hidden="true" className="size-4 text-accent-text" />
                          {file ? file.name : t('start.attachFile')}
                        </label>
                        <input
                          id="brief-file"
                          type="file"
                          accept=".pdf,.png,.jpg,.jpeg,.zip,application/pdf,image/png,image/jpeg,application/zip"
                          onChange={handleFileChange}
                          className="sr-only"
                        />
                        <p className="mt-2 text-sm text-muted-foreground">{t('start.fileHint')}</p>
                        {fileError ? <p role="alert" className="mt-2 text-sm text-danger">{fileError}</p> : null}
                      </div>
                    </div>
                  ) : null}

                  {step === 5 ? (
                    <div className="grid gap-5 sm:grid-cols-2">
                      <label className="block text-sm font-medium">
                        {t('start.name')}
                        <input
                          value={brief.contact.name}
                          onChange={(event) => updateBrief('contact', { ...brief.contact, name: event.target.value })}
                          maxLength={120}
                          autoComplete="name"
                          className={fieldInputClass()}
                        />
                      </label>
                      <label className="block text-sm font-medium">
                        {t('start.email')}
                        <input
                          type="email"
                          value={brief.contact.email}
                          onChange={(event) => updateBrief('contact', { ...brief.contact, email: event.target.value })}
                          maxLength={254}
                          autoComplete="email"
                          className={fieldInputClass()}
                          dir="ltr"
                        />
                      </label>
                      <label className="block text-sm font-medium">
                        {t('start.whatsapp')}
                        <input
                          value={brief.contact.whatsapp}
                          onChange={(event) => updateBrief('contact', { ...brief.contact, whatsapp: event.target.value })}
                          maxLength={40}
                          autoComplete="tel"
                          className={fieldInputClass()}
                          dir="ltr"
                        />
                      </label>
                      <label className="block text-sm font-medium">
                        {t('start.telegram')}
                        <input
                          value={brief.contact.telegram}
                          onChange={(event) => updateBrief('contact', { ...brief.contact, telegram: event.target.value })}
                          maxLength={40}
                          className={fieldInputClass()}
                          dir="ltr"
                        />
                      </label>
                      <label className="block text-sm font-medium sm:col-span-2">
                        {t('start.preferredContactTime')}
                        <select
                          value={brief.details.preferredContactTime}
                          onChange={(event) => updateBrief('details', { ...brief.details, preferredContactTime: event.target.value as ProjectBriefValues['details']['preferredContactTime'] })}
                          className={fieldInputClass()}
                        >
                          {(['anytime', 'morning', 'afternoon', 'evening'] as const).map((time) => (
                            <option key={time} value={time}>{t(`start.options.contactTime.${time}`)}</option>
                          ))}
                        </select>
                        <span className="mt-2 block text-sm font-normal text-muted-foreground">{t('start.contactHint')}</span>
                      </label>
                                                                  <label className="block text-sm font-medium sm:col-span-2">
                        {t('start.budgetRange')}
                        <select
                          value={brief.details.budget}
                          onChange={(event) => updateBrief('details', { ...brief.details, budget: event.target.value as ProjectBriefValues['details']['budget'] })}
                          className={fieldInputClass()}
                        >
                          {(['unspecified', 'small', 'medium', 'large'] as const).map((value) => (
                            <option key={value} value={value}>{t(`start.options.budget.${value}`)}</option>
                          ))}
                        </select>
                        <span className="mt-2 block text-sm font-normal text-muted-foreground">{t('start.budgetHint')}</span>
                      </label>
<div className="sm:col-span-2">
                        <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm text-muted-foreground">
                          <input
                            type="checkbox"
                            checked={brief.consultation}
                            onChange={(event) => setBrief((current) => ({ ...current, consultation: event.target.checked }))}
                            className="mt-1 size-4 accent-violet-500"
                          />
                          <span>
                            <span className="font-medium text-foreground">{t('start.consultationLabel')}</span>
                            <span className="mt-1 block text-sm text-muted-foreground">{t('start.consultationHint')}</span>
                          </span>
                        </label>
                      </div>
<div className="sm:col-span-2">
                        <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm text-muted-foreground">
                          <input
                            type="checkbox"
                            checked={consentAccepted}
                            onChange={(event) => setConsentAccepted(event.target.checked)}
                            className="mt-1 size-4 accent-violet-500"
                          />
                          <span>
                            {t('start.consentLabel')}{' '}
                            <Link to="/terms" className="text-accent-text underline-offset-4 hover:underline">{t('footer.terms')}</Link>
                            {' · '}
                            <Link to="/privacy" className="text-accent-text underline-offset-4 hover:underline">{t('footer.privacy')}</Link>
                          </span>
                        </label>
                      </div>
                      <div className="sm:col-span-2">
                        <TurnstileField
                          key={captchaKey}
                          onToken={handleTurnstileToken}
                          onError={handleTurnstileError}
                        />
                      </div>
                    </div>
                  ) : null}
                </div>

                {stepError ? <p role="alert" className="mt-5 text-sm text-danger">{stepError}</p> : null}
                {submitError ? <p role="alert" className="mt-5 rounded-button border border-ring/40 bg-ring/5 p-3 text-sm text-danger">{submitError}</p> : null}

                <div className="mt-8 flex flex-wrap justify-between gap-3 border-t border-line pt-5">
                  {step > 0 ? (
                    <Button type="button" variant="secondary" size="lg" onClick={() => { setStep((current) => current - 1); setStepError('') }}>
                      {language === 'ar' ? <ArrowRight aria-hidden="true" className="size-4" /> : <ArrowLeft aria-hidden="true" className="size-4" />}
                      {t('start.back')}
                    </Button>
                  ) : <span />}
                  {step < STEPS.length - 1 ? (
                    <Button type="button" size="lg" onClick={() => { if (validateCurrentStep()) setStep((current) => current + 1) }}>
                      {t('start.continue')}
                      {language === 'ar' ? <ArrowLeft aria-hidden="true" className="size-4" /> : <ArrowRight aria-hidden="true" className="size-4" />}
                    </Button>
                  ) : (
                    <Button type="button" size="lg" disabled={isSubmitting || !turnstileToken || !formTicket || !consentAccepted} onClick={() => void submitBrief()}>
                      {isSubmitting ? t('start.sending') : t('start.submit')}
                      <ArrowUpRight aria-hidden="true" className="size-4 rtl:-scale-x-100" />
                    </Button>
                  )}
                </div>
              </div>

              <aside className="rounded-card border border-line bg-card p-5 sm:p-6 lg:sticky lg:top-24">
                <h2 className="text-lg font-semibold">{t('start.summaryTitle')}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{t('start.summaryDescription')}</p>
                <dl className="mt-5 space-y-4 text-sm">
                  <SummaryItem label={t('start.summaryProjectType')} value={brief.service ? t(`start.projectTypes.${brief.service}`) : t('start.notSelected')} />
                  <SummaryItem
                    label={t('start.summaryScope')}
                    value={[...brief.scope.pages.map((item) => t(`start.modules.${item}`)), ...brief.scope.features.map((item) => t(`start.features.${item}`))].join(' · ') || t('start.notSelected')}
                  />
                  <SummaryItem
                    label={t('start.summaryTechnology')}
                    value={brief.tech_choice.mode === 'recommend'
                      ? t('start.options.recommend')
                      : [brief.tech_choice.frontend, brief.tech_choice.backend, brief.tech_choice.database, brief.tech_choice.mobile].filter(Boolean).join(' · ') || t('start.notSelected')}
                  />
                  <SummaryItem
                    label={t('start.summaryTimeline')}
                    value={brief.timeline.targetDate
                      ? dateFormatter.format(new Date(`${brief.timeline.targetDate}T00:00:00`))
                      : t(`start.options.${brief.timeline.flexibility}`)}
                  />
                  <SummaryItem
                    label={t('start.summaryContact')}
                    value={[brief.contact.email, brief.contact.whatsapp, brief.contact.telegram].filter(Boolean).join(' · ') || t('start.notSelected')}
                    selectable
                  />
                </dl>
                <p className="mt-5 border-t border-line pt-4 text-sm leading-relaxed text-muted-foreground">
                  {t('projectProcess.priceNote')}
                </p>
                {brief.details.previewId ? (
                  <div className="mt-4 rounded-button border border-line bg-background p-3 text-sm">
                    <p className="font-medium text-foreground">{t('start.previewAttached')}</p>
                    <p dir="ltr" className="selectable mt-1 break-all text-start text-muted-foreground">
                      {brief.details.previewId}
                    </p>
                  </div>
                ) : null}
              </aside>
            </div>
          </>
        )}
      </Container>
    </section>
  )
}

function StackSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: string
  options: readonly string[]
  onChange: (value: string) => void
}) {
  const { t } = useTranslation()
  return (
    <label className="block text-sm font-medium">
      {label}
      <select value={value} onChange={(event) => onChange(event.target.value)} className={fieldInputClass()}>
        {options.map((option) => (
          <option key={option || 'empty'} value={option}>
            {option ? option : t('start.chooseTechnology')}
          </option>
        ))}
      </select>
    </label>
  )
}

function SummaryItem({
  label,
  value,
  selectable = false,
}: {
  label: string
  value: string
  selectable?: boolean
}) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={`mt-1 break-words leading-relaxed${selectable ? ' selectable' : ''}`} dir="auto">{value}</dd>
    </div>
  )
}
