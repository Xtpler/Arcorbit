import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, BellRing, Braces, Code2, FileText, Globe2, Mail, Power, Save, Share2 } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import {
  AdminBadge,
  AdminConfirmDialog,
  AdminField,
  AdminQueryState,
  AdminToggle,
  adminInputClass,
  adminTextareaClass,
} from '@/components/admin/admin-ui'
import { Button } from '@/components/ui/button'
import { deleteAdminSetting, fetchAdminSettings, saveAdminSetting } from '@/lib/supabase/admin'
import type { Json } from '@/lib/supabase/database.types'
import { normalizeSocialLinks, SOCIAL_KEYS, type SocialKey, type SocialLinks } from '@/lib/supabase/site-settings'

const TABS = ['general', 'contact', 'social', 'legal', 'maintenance', 'notifications'] as const
type SettingsTab = (typeof TABS)[number]

const CHANNEL_KEYS = ['in_app', 'telegram', 'webhook', 'email', 'sound'] as const
type ChannelKey = (typeof CHANNEL_KEYS)[number]

interface BrandDraft {
  name_ar: string
  name_en: string
  tagline_ar: string
  tagline_en: string
}

interface ContactDraft {
  email: string
  phone: string
  whatsapp: string
  telegram: string
}

interface LegalDraft {
  governing_law: string
  dispute_venue: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function readString(record: Record<string, unknown>, key: string): string {
  const value = record[key]
  return typeof value === 'string' ? value : ''
}

function isJsonValue(value: unknown): value is Json {
  if (value === null || typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return true
  }
  if (Array.isArray(value)) return value.every(isJsonValue)
  if (typeof value === 'object') return Object.values(value).every(isJsonValue)
  return false
}

function isMaintenanceOn(value: unknown): boolean {
  return value === true || (isRecord(value) && value.enabled === true)
}

function tabIcon(tab: SettingsTab) {
  if (tab === 'general') return Globe2
  if (tab === 'contact') return Mail
  if (tab === 'social') return Share2
  if (tab === 'legal') return FileText
  if (tab === 'maintenance') return Power
  return BellRing
}

export function SettingsManager({ initialTab, onOpenNotifications }: { initialTab?: string; onOpenNotifications?: () => void }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [activeTab, setActiveTab] = useState<SettingsTab>(
    TABS.includes(initialTab as SettingsTab) ? (initialTab as SettingsTab) : 'general',
  )
  const [brandDraft, setBrandDraft] = useState<BrandDraft>({ name_ar: '', name_en: '', tagline_ar: '', tagline_en: '' })
  const [contactDraft, setContactDraft] = useState<ContactDraft>({ email: '', phone: '', whatsapp: '', telegram: '' })
  const [legalDraft, setLegalDraft] = useState<LegalDraft>({ governing_law: '', dispute_venue: '' })
  const [socialDraft, setSocialDraft] = useState<SocialLinks | null>(null)
  const [socialError, setSocialError] = useState('')
  const [channelsDraft, setChannelsDraft] = useState<Record<ChannelKey, boolean>>({
    in_app: true,
    telegram: false,
    webhook: false,
    email: false,
    sound: false,
  })
  const [maintenanceTarget, setMaintenanceTarget] = useState<'enable' | 'disable' | null>(null)
  const [selectedKey, setSelectedKey] = useState('')
  const [editingKey, setEditingKey] = useState<string | null>(null)
  const [valueText, setValueText] = useState('{}')
  const [jsonError, setJsonError] = useState('')
  const [deleteKey, setDeleteKey] = useState<string | null>(null)

  useEffect(() => {
    if (TABS.includes(initialTab as SettingsTab)) setActiveTab(initialTab as SettingsTab)
  }, [initialTab])

  const settingsQuery = useQuery({ queryKey: ['admin-settings'], queryFn: fetchAdminSettings })
  const settings = settingsQuery.data ?? []
  const savedValue = (key: string): unknown => settings.find((setting) => setting.key === key)?.value

  useEffect(() => {
    if (!settingsQuery.data) return
    const brand = isRecord(savedValue('brand')) ? savedValue('brand') as Record<string, unknown> : {}
    setBrandDraft({
      name_ar: readString(brand, 'name_ar'),
      name_en: readString(brand, 'name_en'),
      tagline_ar: readString(brand, 'tagline_ar'),
      tagline_en: readString(brand, 'tagline_en'),
    })
    const contact = isRecord(savedValue('contact')) ? savedValue('contact') as Record<string, unknown> : {}
    setContactDraft({
      email: readString(contact, 'email'),
      phone: readString(contact, 'phone'),
      whatsapp: readString(contact, 'whatsapp'),
      telegram: readString(contact, 'telegram'),
    })
    const legal = isRecord(savedValue('legal')) ? savedValue('legal') as Record<string, unknown> : {}
    setLegalDraft({
      governing_law: readString(legal, 'governing_law'),
      dispute_venue: readString(legal, 'dispute_venue'),
    })
    const savedChannels = isRecord(savedValue('notification_channels')) ? savedValue('notification_channels') as Record<string, unknown> : {}
    setChannelsDraft({
      in_app: savedChannels.in_app !== false,
      telegram: savedChannels.telegram === true,
      webhook: savedChannels.webhook === true,
      email: savedChannels.email === true,
      sound: savedChannels.sound === true,
    })
    setSocialDraft(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settingsQuery.data])

  const maintenanceOn = isMaintenanceOn(savedValue('maintenance_mode'))

  const saveMutation = useMutation({
    mutationFn: (values: { key: string; value: Json; successKey?: string }) =>
      saveAdminSetting(values.key, values.value),
    onSuccess: async (_data, values) => {
      setJsonError('')
      setSocialError('')
      setMaintenanceTarget(null)
      toast.success(t(values.successKey ?? 'adminApp.settings.saved'))
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-settings'] }),
        queryClient.invalidateQueries({ queryKey: ['site-settings-contact'] }),
        queryClient.invalidateQueries({ queryKey: ['site-setting', 'maintenance_mode'] }),
        queryClient.invalidateQueries({ queryKey: ['notification-channels'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-overview'] }),
      ])
    },
    onError: () => toast.error(t('adminApp.settings.saveFailed')),
  })

  const deleteMutation = useMutation({
    mutationFn: (key: string) => deleteAdminSetting(key),
    onSuccess: async () => {
      setDeleteKey(null)
      setSelectedKey('')
      setEditingKey(null)
      setValueText('{}')
      toast.success(t('adminApp.deleted'))
      await queryClient.invalidateQueries({ queryKey: ['admin-settings'] })
    },
    onError: () => toast.error(t('adminApp.actionError')),
  })

  const savingKey = saveMutation.isPending ? saveMutation.variables?.key : null

  function saveBrand(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    saveMutation.mutate({
      key: 'brand',
      value: {
        name_ar: brandDraft.name_ar.trim(),
        name_en: brandDraft.name_en.trim(),
        tagline_ar: brandDraft.tagline_ar.trim(),
        tagline_en: brandDraft.tagline_en.trim(),
      },
      successKey: 'adminApp.settings.saved',
    })
  }

  function saveContact(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    saveMutation.mutate({
      key: 'contact',
      value: {
        email: contactDraft.email.trim(),
        phone: contactDraft.phone.trim(),
        whatsapp: contactDraft.whatsapp.trim(),
        telegram: contactDraft.telegram.trim(),
      },
      successKey: 'adminApp.settings.saved',
    })
  }

  function saveLegal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    saveMutation.mutate({
      key: 'legal',
      value: {
        governing_law: legalDraft.governing_law.trim(),
        dispute_venue: legalDraft.dispute_venue.trim(),
      },
      successKey: 'adminApp.settings.legalSaved',
    })
  }

  const socialLinks = socialDraft ?? normalizeSocialLinks(savedValue('social_links'))

  function updateSocialLink(key: SocialKey, patch: Partial<{ url: string; enabled: boolean }>) {
    setSocialDraft((current) => {
      const base = current ?? normalizeSocialLinks(savedValue('social_links'))
      return { ...base, [key]: { ...base[key], ...patch } }
    })
  }

  function saveSocialLinks() {
    setSocialError('')
    const links = normalizeSocialLinks(socialLinks)
    for (const key of SOCIAL_KEYS) {
      const item = links[key]
      if (item.enabled && !item.url.trim().startsWith('https://')) {
        setSocialError(t('adminApp.settings.socialInvalid'))
        return
      }
    }
    saveMutation.mutate({
      key: 'social_links',
      value: links as unknown as Json,
      successKey: 'adminApp.settings.socialSaved',
    })
  }

  function saveChannels() {
    saveMutation.mutate({
      key: 'notification_channels',
      value: { ...channelsDraft },
      successKey: 'adminApp.settings.channelsSaved',
    })
  }

  function confirmMaintenance() {
    if (!maintenanceTarget) return
    const next = maintenanceTarget === 'enable'
    saveMutation.mutate({
      key: 'maintenance_mode',
      value: next,
      successKey: next ? 'adminApp.settings.maintenanceEnabled' : 'adminApp.settings.maintenanceDisabled',
    })
  }

  function chooseSetting(key: string) {
    const setting = settings.find((item) => item.key === key)
    if (!setting) return
    setSelectedKey(setting.key)
    setEditingKey(setting.key)
    setValueText(JSON.stringify(setting.value, null, 2))
    setJsonError('')
  }

  function resetJsonEditor() {
    setSelectedKey('')
    setEditingKey(null)
    setValueText('{}')
    setJsonError('')
  }

  function saveJsonSetting(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setJsonError('')
    const formData = new FormData(event.currentTarget)
    const key = String(formData.get('key') ?? '').trim()
    if (!/^[a-zA-Z0-9._-]+$/.test(key)) {
      setJsonError(t('adminApp.actionError'))
      return
    }
    try {
      const parsed: unknown = JSON.parse(valueText)
      if (!isJsonValue(parsed)) throw new Error('invalid')
      saveMutation.mutate({ key, value: parsed, successKey: 'adminApp.saved' })
      setSelectedKey(key)
      setEditingKey(key)
    } catch {
      setJsonError(t('adminApp.settings.invalidJson'))
    }
  }

  const channelsFromDraft = {
    in_app: channelsDraft.in_app,
    telegram: channelsDraft.telegram,
    webhook: channelsDraft.webhook,
    email: channelsDraft.email,
    sound: channelsDraft.sound,
  }
  const savedChannelsRecord = isRecord(savedValue('notification_channels'))
    ? savedValue('notification_channels') as Record<string, unknown>
    : {}
  const channelsSaved = CHANNEL_KEYS.every((key) => {
    const saved = key === 'in_app' ? savedChannelsRecord.in_app !== false : savedChannelsRecord[key] === true
    return saved === channelsFromDraft[key]
  })

  return (
    <div className="space-y-5">
      <header>
        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t('adminApp.settings.title')}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t('adminApp.settings.subtitle')}</p>
      </header>

      <div role="tablist" aria-label={t('adminApp.settings.title')} className="flex flex-wrap gap-2 rounded-card border border-line bg-card p-2">
        {TABS.map((tab) => {
          const Icon = tabIcon(tab)
          const active = activeTab === tab
          return (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab)}
              className={`inline-flex min-h-11 items-center gap-2 rounded-button border px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                active
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-line bg-background text-muted-foreground hover:text-foreground'
              }`}
            >
              <Icon aria-hidden="true" className="size-4" />
              {t(`adminApp.settings.tabs.${tab}`)}
              {tab === 'maintenance' && maintenanceOn ? (
                <span aria-hidden="true" className="size-2 rounded-full bg-amber-400" />
              ) : null}
            </button>
          )
        })}
      </div>

      <AdminQueryState
        loading={settingsQuery.isPending}
        error={settingsQuery.isError}
        empty={false}
        onRetry={() => void settingsQuery.refetch()}
      >
        <>
          {activeTab === 'general' ? (
            <div className="space-y-5">
              <form className="space-y-4 rounded-card border border-line bg-card p-4 sm:p-5" onSubmit={saveBrand}>
                <div>
                  <h3 className="text-lg font-semibold">{t('adminApp.settings.generalTitle')}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{t('adminApp.settings.generalHint')}</p>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <AdminField label={t('adminApp.settings.brandNameAr')}>
                    <input
                      dir="rtl"
                      value={brandDraft.name_ar}
                      maxLength={120}
                      onChange={(event) => setBrandDraft((current) => ({ ...current, name_ar: event.target.value }))}
                      className={adminInputClass}
                    />
                  </AdminField>
                  <AdminField label={t('adminApp.settings.brandNameEn')}>
                    <input
                      dir="ltr"
                      value={brandDraft.name_en}
                      maxLength={120}
                      onChange={(event) => setBrandDraft((current) => ({ ...current, name_en: event.target.value }))}
                      className={adminInputClass}
                    />
                  </AdminField>
                  <AdminField label={t('adminApp.settings.taglineAr')}>
                    <input
                      dir="rtl"
                      value={brandDraft.tagline_ar}
                      maxLength={200}
                      onChange={(event) => setBrandDraft((current) => ({ ...current, tagline_ar: event.target.value }))}
                      className={adminInputClass}
                    />
                  </AdminField>
                  <AdminField label={t('adminApp.settings.taglineEn')}>
                    <input
                      dir="ltr"
                      value={brandDraft.tagline_en}
                      maxLength={200}
                      onChange={(event) => setBrandDraft((current) => ({ ...current, tagline_en: event.target.value }))}
                      className={adminInputClass}
                    />
                  </AdminField>
                </div>
                <Button type="submit" className="min-h-11" disabled={savingKey === 'brand'}>
                  <Save aria-hidden="true" className="size-4" />
                  {savingKey === 'brand' ? t('adminApp.saving') : t('adminApp.save')}
                </Button>
              </form>

              <details className="rounded-card border border-line bg-card p-4 sm:p-5">
                <summary className="flex min-h-11 cursor-pointer items-center gap-2 font-semibold">
                  <Braces aria-hidden="true" className="size-4" />
                  {t('adminApp.settings.freeform')}
                </summary>
                <p className="mt-1 text-sm text-muted-foreground">{t('adminApp.settings.freeformHint')}</p>
                <p className="mt-2 text-xs text-muted-foreground">
                  {t('adminApp.settings.keysCount', { count: settings.length })}
                </p>
                <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(12rem,0.6fr)_minmax(0,1.4fr)]">
                  <div className="space-y-2">
                    <Button type="button" size="sm" variant="secondary" className="min-h-10" onClick={resetJsonEditor}>
                      <Code2 aria-hidden="true" className="size-3.5" />
                      {t('adminApp.settings.newSetting')}
                    </Button>
                    <ul className="max-h-72 space-y-1.5 overflow-y-auto">
                      {settings.map((setting) => (
                        <li key={setting.key}>
                          <button
                            type="button"
                            aria-pressed={selectedKey === setting.key}
                            onClick={() => chooseSetting(setting.key)}
                            className={`min-h-10 w-full truncate rounded-button border px-3 py-2 text-start font-mono text-xs ${
                              selectedKey === setting.key
                                ? 'border-ring/60 bg-card-strong'
                                : 'border-line bg-background hover:border-line-strong'
                            }`}
                          >
                            {setting.key}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <form className="space-y-3" onSubmit={saveJsonSetting}>
                    <AdminField label={t('adminApp.settings.keyLabel')}>
                      <input
                        name="key"
                        value={editingKey ?? selectedKey}
                        onChange={(event) => {
                          setSelectedKey(event.target.value)
                          setEditingKey(event.target.value || null)
                        }}
                        maxLength={80}
                        pattern="[a-zA-Z0-9._-]+"
                        readOnly={Boolean(editingKey && settings.some((setting) => setting.key === editingKey))}
                        required
                        className={`${adminInputClass} font-mono`}
                      />
                    </AdminField>
                    <AdminField label={t('adminApp.settings.valueLabel')}>
                      <textarea
                        value={valueText}
                        onChange={(event) => setValueText(event.target.value)}
                        rows={10}
                        dir="ltr"
                        spellCheck={false}
                        className={`${adminTextareaClass} font-mono`}
                      />
                    </AdminField>
                    {jsonError ? <p role="alert" className="text-sm text-danger">{jsonError}</p> : null}
                    <div className="flex flex-wrap gap-2">
                      <Button type="submit" className="min-h-11" disabled={saveMutation.isPending}>
                        {saveMutation.isPending ? t('adminApp.saving') : t('adminApp.settings.saveJson')}
                      </Button>
                      {editingKey && settings.some((setting) => setting.key === editingKey) ? (
                        <Button type="button" variant="secondary" className="min-h-11" onClick={() => setDeleteKey(editingKey)}>
                          {t('adminApp.delete')}
                        </Button>
                      ) : null}
                    </div>
                  </form>
                </div>
              </details>
            </div>
          ) : null}

          {activeTab === 'contact' ? (
            <form className="space-y-4 rounded-card border border-line bg-card p-4 sm:p-5" onSubmit={saveContact}>
              <div>
                <h3 className="text-lg font-semibold">{t('adminApp.settings.contactTitle')}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{t('adminApp.settings.contactHint')}</p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <AdminField label={t('adminApp.settings.contactEmail')}>
                  <input
                    type="email"
                    dir="ltr"
                    value={contactDraft.email}
                    maxLength={160}
                    onChange={(event) => setContactDraft((current) => ({ ...current, email: event.target.value }))}
                    className={adminInputClass}
                  />
                </AdminField>
                <AdminField label={t('adminApp.settings.contactPhone')}>
                  <input
                    type="tel"
                    dir="ltr"
                    value={contactDraft.phone}
                    maxLength={60}
                    onChange={(event) => setContactDraft((current) => ({ ...current, phone: event.target.value }))}
                    className={adminInputClass}
                  />
                </AdminField>
                <AdminField label={t('adminApp.settings.whatsapp')}>
                  <input
                    type="tel"
                    dir="ltr"
                    value={contactDraft.whatsapp}
                    maxLength={60}
                    onChange={(event) => setContactDraft((current) => ({ ...current, whatsapp: event.target.value }))}
                    className={adminInputClass}
                  />
                </AdminField>
                <AdminField label={t('adminApp.settings.telegram')}>
                  <input
                    dir="ltr"
                    value={contactDraft.telegram}
                    maxLength={160}
                    onChange={(event) => setContactDraft((current) => ({ ...current, telegram: event.target.value }))}
                    className={adminInputClass}
                  />
                </AdminField>
              </div>
              <Button type="submit" className="min-h-11" disabled={savingKey === 'contact'}>
                <Save aria-hidden="true" className="size-4" />
                {savingKey === 'contact' ? t('adminApp.saving') : t('adminApp.save')}
              </Button>
            </form>
          ) : null}

          {activeTab === 'social' ? (
            <section className="space-y-4 rounded-card border border-line bg-card p-4 sm:p-5">
              <div>
                <h3 className="text-lg font-semibold">{t('adminApp.settings.socialTitle')}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{t('adminApp.settings.socialHint')}</p>
              </div>
              <ul className="space-y-3">
                {SOCIAL_KEYS.map((key) => {
                  const item = socialLinks[key]
                  const network = t(`adminApp.settings.socialLabel.${key}`)
                  return (
                    <li
                      key={key}
                      className="grid gap-3 rounded-button border border-line bg-background p-3 sm:grid-cols-[minmax(6rem,9rem)_minmax(0,1fr)_auto] sm:items-center"
                    >
                      <label htmlFor={`social-${key}-url`} className="text-sm font-medium">{network}</label>
                      <input
                        id={`social-${key}-url`}
                        type="url"
                        inputMode="url"
                        dir="ltr"
                        placeholder={t('adminApp.settings.socialUrl')}
                        value={item.url}
                        disabled={saveMutation.isPending}
                        onChange={(event) => updateSocialLink(key, { url: event.target.value })}
                        className={adminInputClass}
                      />
                      <div className="flex min-h-11 items-center gap-2 text-sm">
                        <AdminToggle
                          checked={item.enabled}
                          onChange={(checked) => updateSocialLink(key, { enabled: checked })}
                          label={`${network}: ${t('adminApp.settings.socialEnabled')}`}
                          disabled={saveMutation.isPending}
                        />
                        <span className="text-xs text-muted-foreground">{t('adminApp.settings.socialEnabled')}</span>
                      </div>
                    </li>
                  )
                })}
              </ul>
              {SOCIAL_KEYS.every((key) => !socialLinks[key].url) ? (
                <p className="text-sm text-muted-foreground">{t('adminApp.settings.socialEmpty')}</p>
              ) : null}
              {socialError ? (
                <p role="alert" className="rounded-button border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-700 dark:text-red-300">
                  {socialError}
                </p>
              ) : null}
              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" className="min-h-11" disabled={saveMutation.isPending} onClick={saveSocialLinks}>
                  <Save aria-hidden="true" className="size-4" />
                  {savingKey === 'social_links' ? t('adminApp.saving') : t('adminApp.save')}
                </Button>
                {socialDraft ? (
                  <Button type="button" variant="secondary" className="min-h-11" disabled={saveMutation.isPending} onClick={() => setSocialDraft(null)}>
                    {t('adminApp.cancel')}
                  </Button>
                ) : null}
              </div>
            </section>
          ) : null}

          {activeTab === 'legal' ? (
            <form className="space-y-4 rounded-card border border-line bg-card p-4 sm:p-5" onSubmit={saveLegal}>
              <div>
                <h3 className="text-lg font-semibold">{t('adminApp.settings.legalTitle')}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{t('adminApp.settings.legalHint')}</p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <AdminField label={t('adminApp.settings.governingLaw')} hint={t('adminApp.settings.legalHintPublic')}>
                  <input
                    value={legalDraft.governing_law}
                    maxLength={200}
                    onChange={(event) => setLegalDraft((current) => ({ ...current, governing_law: event.target.value }))}
                    className={adminInputClass}
                  />
                </AdminField>
                <AdminField label={t('adminApp.settings.disputeVenue')}>
                  <input
                    value={legalDraft.dispute_venue}
                    maxLength={200}
                    onChange={(event) => setLegalDraft((current) => ({ ...current, dispute_venue: event.target.value }))}
                    className={adminInputClass}
                  />
                </AdminField>
              </div>
              <Button type="submit" className="min-h-11" disabled={savingKey === 'legal'}>
                <Save aria-hidden="true" className="size-4" />
                {savingKey === 'legal' ? t('adminApp.saving') : t('adminApp.save')}
              </Button>
            </form>
          ) : null}

          {activeTab === 'maintenance' ? (
            <section className="space-y-4 rounded-card border border-line bg-card p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-lg font-semibold">{t('adminApp.settings.maintenanceTitle')}</h3>
                  <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{t('adminApp.settings.maintenanceHint')}</p>
                </div>
                <AdminBadge tone={maintenanceOn ? 'warning' : 'success'}>
                  {t(maintenanceOn ? 'adminApp.settings.maintenanceOn' : 'adminApp.settings.maintenanceOff')}
                </AdminBadge>
              </div>
              <div className={`flex items-start gap-3 rounded-button border p-3 ${maintenanceOn ? 'border-amber-500/40 bg-amber-500/10' : 'border-line bg-background'}`}>
                <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-amber-500" />
                <p className="text-sm text-muted-foreground">
                  {t(maintenanceOn ? 'adminApp.maintenanceBanner' : 'adminApp.settings.maintenanceHint')}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant={maintenanceOn ? 'secondary' : 'primary'}
                  className="min-h-11"
                  disabled={savingKey === 'maintenance_mode'}
                  onClick={() => setMaintenanceTarget(maintenanceOn ? 'disable' : 'enable')}
                >
                  <Power aria-hidden="true" className="size-4" />
                  {savingKey === 'maintenance_mode'
                    ? t('adminApp.saving')
                    : t(maintenanceOn ? 'adminApp.settings.disableMaintenance' : 'adminApp.settings.enableMaintenance')}
                </Button>
              </div>
            </section>
          ) : null}

          {activeTab === 'notifications' ? (
            <section className="space-y-4 rounded-card border border-line bg-card p-4 sm:p-5">
              <div>
                <h3 className="text-lg font-semibold">{t('adminApp.settings.channelsTitle')}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{t('adminApp.settings.channelsHint')}</p>
              </div>
              <ul className="space-y-2">
                {CHANNEL_KEYS.map((channel) => (
                  <li
                    key={channel}
                    className="flex min-h-11 items-center justify-between gap-3 rounded-button border border-line bg-background p-3"
                  >
                    <span className="text-sm font-medium">{t(`adminApp.settings.channel${channel === 'in_app' ? 'InApp' : channel.charAt(0).toUpperCase() + channel.slice(1)}`)}</span>
                    <AdminToggle
                      checked={channelsDraft[channel]}
                      onChange={(checked) => setChannelsDraft((current) => ({ ...current, [channel]: checked }))}
                      label={t(`adminApp.settings.channel${channel === 'in_app' ? 'InApp' : channel.charAt(0).toUpperCase() + channel.slice(1)}`)}
                      disabled={saveMutation.isPending}
                    />
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" className="min-h-11" disabled={saveMutation.isPending || channelsSaved} onClick={saveChannels}>
                  <Save aria-hidden="true" className="size-4" />
                  {savingKey === 'notification_channels' ? t('adminApp.saving') : t('adminApp.save')}
                </Button>
                <Button type="button" variant="secondary" className="min-h-11" onClick={() => onOpenNotifications?.()}>
                  {t('adminApp.settings.notificationSettingsLink')}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">{t('adminApp.settings.notificationSettingsHint')}</p>
            </section>
          ) : null}
        </>
      </AdminQueryState>

      <AdminConfirmDialog
        open={Boolean(maintenanceTarget)}
        title={t(maintenanceTarget === 'enable' ? 'adminApp.settings.confirmEnableTitle' : 'adminApp.settings.confirmDisableTitle')}
        message={t(maintenanceTarget === 'enable' ? 'adminApp.settings.confirmEnableMessage' : 'adminApp.settings.confirmDisableMessage')}
        confirmLabel={t(maintenanceTarget === 'enable' ? 'adminApp.settings.enableMaintenance' : 'adminApp.settings.disableMaintenance')}
        cancelLabel={t('adminApp.cancel')}
        busy={savingKey === 'maintenance_mode'}
        onConfirm={confirmMaintenance}
        onCancel={() => setMaintenanceTarget(null)}
      />

      <AdminConfirmDialog
        open={Boolean(deleteKey)}
        title={t('adminApp.delete')}
        message={deleteKey ? `${deleteKey}` : ''}
        confirmLabel={t('adminApp.delete')}
        cancelLabel={t('adminApp.cancel')}
        busy={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteKey) deleteMutation.mutate(deleteKey)
        }}
        onCancel={() => setDeleteKey(null)}
      />
    </div>
  )
}
