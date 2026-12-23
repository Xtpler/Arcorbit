import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { ContentState } from '@/components/content/content-state'
import { Button } from '@/components/ui/button'
import { deleteAdminSetting, fetchAdminSettings, saveAdminSetting } from '@/lib/supabase/admin'
import type { Json } from '@/lib/supabase/database.types'
import { normalizeSocialLinks, SOCIAL_KEYS, type SocialKey, type SocialLinks } from '@/lib/supabase/site-settings'

function isJsonValue(value: unknown): value is Json {
  if (
    value === null ||
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  ) {
    return true
  }
  if (Array.isArray(value)) {
    return value.every(isJsonValue)
  }
  if (typeof value === 'object') {
    return Object.values(value).every(isJsonValue)
  }
  return false
}

export function SettingsManager() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [selectedKey, setSelectedKey] = useState('')
  const [editingKey, setEditingKey] = useState<string | null>(null)
  const [valueText, setValueText] = useState('{}')
  const [actionError, setActionError] = useState('')
  const [socialDraft, setSocialDraft] = useState<SocialLinks | null>(null)
  const settingsQuery = useQuery({
    queryKey: ['admin-settings'],
    queryFn: fetchAdminSettings,
  })
  const saveMutation = useMutation({
    mutationFn: (setting: { key: string; value: Json }) =>
      saveAdminSetting(setting.key, setting.value),
    onSuccess: async (_data, setting) => {
      setSelectedKey(setting.key)
      setEditingKey(setting.key)
      setValueText(JSON.stringify(setting.value, null, 2))
      setActionError('')
      toast.success(t('admin.saved'))
      await queryClient.invalidateQueries({ queryKey: ['admin-settings'] })
      if (setting.key === 'notification_channels') {
        await queryClient.invalidateQueries({ queryKey: ['notification-channels'] })
      }
      if (setting.key === 'maintenance_mode') {
        await queryClient.invalidateQueries({ queryKey: ['site-setting', 'maintenance_mode'] })
      }
      if (setting.key === 'social_links') {
        setSocialDraft(null)
        await queryClient.invalidateQueries({ queryKey: ['site-settings-contact'] })
      }
    },
    onError: () => {
      setActionError(t('admin.actionError'))
      toast.error(t('admin.actionError'))
    },
  })

  const saveSocialMutation = useMutation({
    mutationFn: (value: SocialLinks) => saveAdminSetting('social_links', value as unknown as Json),
    onSuccess: async () => {
      setSocialDraft(null)
      setActionError('')
      toast.success(t('admin.saved'))
      await queryClient.invalidateQueries({ queryKey: ['admin-settings'] })
      await queryClient.invalidateQueries({ queryKey: ['site-settings-contact'] })
    },
    onError: () => {
      setActionError(t('admin.actionError'))
      toast.error(t('admin.actionError'))
    },
  })
  const deleteMutation = useMutation({
    mutationFn: deleteAdminSetting,
    onSuccess: async () => {
      setSelectedKey('')
      setEditingKey(null)
      setValueText('{}')
      toast.success(t('admin.deleted'))
      await queryClient.invalidateQueries({ queryKey: ['admin-settings'] })
    },
    onError: () => {
      setActionError(t('admin.actionError'))
      toast.error(t('admin.actionError'))
    },
  })

  function chooseSetting(key: string) {
    const setting = settingsQuery.data?.find((item) => item.key === key)
    if (!setting) return
    setSelectedKey(setting.key)
    setEditingKey(setting.key)
    setValueText(JSON.stringify(setting.value, null, 2))
    setActionError('')
  }

  function saveSetting(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setActionError('')
    const formData = new FormData(event.currentTarget)
    const key = String(formData.get('key') ?? '').trim()
    try {
      const parsed: unknown = JSON.parse(valueText)
      if (!isJsonValue(parsed)) {
        throw new Error(t('admin.invalidJson'))
      }
      saveMutation.mutate({ key, value: parsed })
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : t('admin.invalidJson'),
      )
    }
  }

  function deleteSetting() {
    if (editingKey && window.confirm(t('admin.confirmDelete'))) {
      deleteMutation.mutate(editingKey)
    }
  }

  const maintenanceSetting = settingsQuery.data?.find(
    (setting) => setting.key === 'maintenance_mode',
  )
  const maintenanceValue = maintenanceSetting?.value
  const maintenanceEnabled = maintenanceValue === true ||
    (typeof maintenanceValue === 'object' &&
      maintenanceValue !== null &&
      !Array.isArray(maintenanceValue) &&
      maintenanceValue.enabled === true)
  const savedChannels = settingsQuery.data?.find(
    (setting) => setting.key === 'notification_channels',
  )?.value
  const notificationChannels = {
    in_app: true,
    telegram: true,
    email: false,
    sound: false,
    ...(typeof savedChannels === 'object' &&
    savedChannels !== null &&
    !Array.isArray(savedChannels)
      ? Object.fromEntries(
          Object.entries(savedChannels).filter(
            (entry): entry is [string, Json] =>
              ['in_app', 'telegram', 'email', 'sound'].includes(entry[0]),
          ),
        )
      : {}),
  }

  const socialKeys: SocialKey[] = [...SOCIAL_KEYS]
  const savedSocialLinks = settingsQuery.data?.find((setting) => setting.key === 'social_links')?.value
  const socialLinks = socialDraft ?? normalizeSocialLinks(savedSocialLinks)
  const socialBusy = settingsQuery.isPending || saveSocialMutation.isPending

  function updateSocialLink(key: SocialKey, patch: Partial<{ url: string; enabled: boolean }>) {
    setSocialDraft((current) => {
      const base = current ?? normalizeSocialLinks(savedSocialLinks)
      return { ...base, [key]: { ...base[key], ...patch } }
    })
  }

  function saveSocialLinks() {
    setActionError('')
    saveSocialMutation.mutate(normalizeSocialLinks(socialLinks))
  }

  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl font-semibold">{t('admin.settings')}</h1>
        <Button
          type="button"
          variant="secondary"
          onClick={() => {
            setSelectedKey('')
            setEditingKey(null)
            setValueText('{}')
            setActionError('')
          }}
        >
          {t('admin.createSetting')}
        </Button>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-card border border-line bg-card p-4">
        <div>
          <h2 className="font-semibold">{t('admin.maintenance')}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {t('admin.maintenanceDescription')}
          </p>
        </div>
        <fieldset className="mt-4 rounded-card border border-line bg-card p-4">
          <legend className="px-1 font-semibold">{t('admin.notificationChannels')}</legend>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            {(['in_app', 'telegram', 'email', 'sound'] as const).map((channel) => (
              <label key={channel} className="flex min-h-11 items-center gap-3 text-sm">
                <input
                  type="checkbox"
                  checked={Boolean(notificationChannels[channel])}
                  disabled={settingsQuery.isPending || saveMutation.isPending}
                  onChange={(event) =>
                    saveMutation.mutate({
                      key: 'notification_channels',
                      value: {
                        ...notificationChannels,
                        [channel]: event.currentTarget.checked,
                      },
                    })
                  }
                  className="size-4 accent-gate-violet"
                />
                {t(`admin.notificationChannelLabels.${channel}`)}
              </label>
            ))}
          </div>
        </fieldset>
        <Button
          type="button"
          variant={maintenanceEnabled ? 'secondary' : 'primary'}
          aria-pressed={maintenanceEnabled}
          disabled={settingsQuery.isPending || saveMutation.isPending}
          onClick={() =>
            saveMutation.mutate({
              key: 'maintenance_mode',
              value: !maintenanceEnabled,
            })
          }
        >
          {t(maintenanceEnabled ? 'admin.disableMaintenance' : 'admin.enableMaintenance')}
        </Button>
      </div>

      <fieldset className="mt-4 rounded-card border border-line bg-card p-4">
        <legend className="px-1 font-semibold">{t('admin.socialLinks.title')}</legend>
        <p className="mt-1 text-sm text-muted-foreground">{t('admin.socialLinks.description')}</p>
        <div className="mt-4 space-y-3">
          {socialKeys.map((key) => {
            const item = socialLinks[key]
            const network = t(`admin.socialLinks.${key}`)
            const stateLabel = t(item.enabled ? 'admin.socialLinks.enabled' : 'admin.socialLinks.disabled')
            return (
              <div key={key} className="grid gap-3 rounded-button border border-line/70 p-3 sm:grid-cols-[minmax(7rem,10rem)_minmax(0,1fr)_auto] sm:items-center">
                <label className="text-sm font-medium" htmlFor={`social-${key}-url`}>
                  {network}
                </label>
                <input
                  id={`social-${key}-url`}
                  type="url"
                  inputMode="url"
                  dir="ltr"
                  placeholder="https://..."
                  value={item.url}
                  disabled={socialBusy}
                  onChange={(event) => updateSocialLink(key, { url: event.target.value })}
                  className="min-h-10 w-full rounded-button border border-line bg-background px-3 text-sm"
                />
                <div className="flex min-h-10 items-center gap-2 text-sm">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={item.enabled}
                    aria-label={`${network}: ${stateLabel}`}
                    disabled={socialBusy}
                    onClick={() => updateSocialLink(key, { enabled: !item.enabled })}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-60 ${item.enabled ? 'border-glow/60 bg-glow/80' : 'border-line bg-background'}`}
                  >
                    <span
                      aria-hidden="true"
                      className={`inline-block size-4 rounded-full bg-foreground shadow transition-transform ${item.enabled ? 'translate-x-5 rtl:-translate-x-5' : 'translate-x-1 rtl:-translate-x-1'}`}
                    />
                  </button>
                  <span className="text-muted-foreground">{stateLabel}</span>
                </div>
              </div>
            )
          })}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button type="button" disabled={socialBusy} onClick={saveSocialLinks}>
            {saveSocialMutation.isPending ? t('admin.saving') : t('admin.socialLinks.save')}
          </Button>
        </div>
      </fieldset>

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(14rem,0.7fr)_minmax(0,1.3fr)]">
        <div>
          <ContentState
            loading={settingsQuery.isPending}
            error={settingsQuery.isError}
            empty={false}
          />
          {settingsQuery.data?.length === 0 && !settingsQuery.isPending && !settingsQuery.isError ? (
            <p className="rounded-card border border-line bg-card p-4 text-sm text-muted-foreground">{t('admin.empty')}</p>
          ) : null}
          <ul className="space-y-2">
            {settingsQuery.data?.map((setting) => (
              <li key={setting.key}>
                <button
                  type="button"
                  aria-pressed={selectedKey === setting.key}
                  onClick={() => chooseSetting(setting.key)}
                  className={`w-full rounded-button border px-3 py-2 text-start text-sm ${selectedKey === setting.key ? 'border-glow/60 bg-card' : 'border-line bg-card hover:border-line-strong'}`}
                >
                  {setting.key}
                </button>
              </li>
            ))}
          </ul>
        </div>
        <form className="space-y-3 rounded-card border border-line bg-card p-4" onSubmit={saveSetting}>
          <label className="block text-sm font-medium">
            {t('admin.settingKey')}
            <input
              name="key"
              value={editingKey ?? selectedKey}
              onChange={(event) => {
                setSelectedKey(event.target.value)
                setEditingKey(event.target.value || null)
              }}
              maxLength={80}
              pattern="[a-zA-Z0-9._-]+"
              readOnly={Boolean(
                editingKey &&
                settingsQuery.data?.some((setting) => setting.key === editingKey),
              )}
              required
              className="mt-1 h-10 w-full rounded-button border border-line bg-background px-3 text-sm"
            />
          </label>
          <label className="block text-sm font-medium">
            {t('admin.settingValue')}
            <textarea
              value={valueText}
              onChange={(event) => setValueText(event.target.value)}
              rows={16}
              dir="auto"
              spellCheck={false}
              className="mt-1 w-full rounded-button border border-line bg-background p-3 font-mono text-sm"
            />
          </label>
          {actionError ? <p role="alert" className="text-sm text-glow">{actionError}</p> : null}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? t('admin.saving') : t('admin.save')}
            </Button>
            {editingKey && settingsQuery.data?.some((setting) => setting.key === editingKey) ? (
              <Button type="button" variant="secondary" disabled={deleteMutation.isPending} onClick={deleteSetting}>
                {t('admin.delete')}
              </Button>
            ) : null}
          </div>
        </form>
      </div>
    </section>
  )
}
