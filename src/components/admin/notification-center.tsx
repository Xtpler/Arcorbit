import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  BellRing,
  CheckCheck,
  FlaskConical,
  RefreshCw,
  Settings2,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'

import { formatDate } from '@/lib/format'
import { AdminBadge, AdminField, AdminQueryState, AdminToggle, adminInputClass } from '@/components/admin/admin-ui'
import { playNotificationTone, notificationTitle } from '@/components/notifications/notification-bell'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/use-auth'
import {
  fetchAdminSettings,
  fetchNotificationDeliveries,
  fetchNotificationPreferences,
  saveAdminSetting,
  saveNotificationPreferences,
  sendTestNotification,
  type TestNotificationResult,
} from '@/lib/supabase/admin'
import { supabase } from '@/lib/supabase/client'
import type { Json, NotificationPreferenceRow, NotificationRow } from '@/lib/supabase/database.types'

const NOTIFICATION_TYPES = [
  'new_request', 'new_idea', 'new_client', 'contact_message', 'project_approved',
  'system_error', 'new_message', 'project_update', 'milestone_completed',
  'error_spike', 'general',
] as const

const CHANNELS = ['in_app', 'telegram', 'webhook', 'email'] as const

interface OwnerChannels {
  in_app: boolean
  telegram: boolean
  webhook: boolean
  email: boolean
  sound: boolean
}

function readChannels(value: unknown): OwnerChannels {
  const record = typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
  const read = (key: string, fallback: boolean) =>
    typeof record[key] === 'boolean' ? (record[key] as boolean) : fallback
  return {
    in_app: read('in_app', true),
    telegram: read('telegram', true),
    webhook: read('webhook', true),
    email: read('email', false),
    sound: read('sound', false),
  }
}

function reasonLabel(reason: string | undefined, t: (key: string) => string): string {
  if (!reason) return ''
  if (reason === 'not_configured') return t('adminApp.notifications.reasonNotConfigured')
  if (reason === 'channel_disabled') return t('adminApp.notifications.reasonChannelDisabled')
  if (reason === 'not_requested') return t('adminApp.notifications.reasonNotRequested')
  if (reason === 'database_error') return t('adminApp.notifications.reasonDatabaseError')
  if (reason === 'timeout') return t('adminApp.notifications.reasonTimeout')
  if (reason === 'network_error') return t('adminApp.notifications.reasonNetwork')
  if (reason.startsWith('http_')) return `${t('adminApp.notifications.reasonHttp')} (${reason.slice(5)})`
  return reason
}

export function NotificationCenter() {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const locale = i18n.resolvedLanguage === 'ar' ? 'ar' : 'en'
  const [typeFilter, setTypeFilter] = useState('all')
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [testResult, setTestResult] = useState<TestNotificationResult | null>(null)

  const notificationsQuery = useQuery({
    queryKey: ['admin-notifications', user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('recipient_id', user!.id)
        .order('created_at', { ascending: false })
        .limit(100)
      if (error) throw error
      return (data ?? []) as NotificationRow[]
    },
    enabled: Boolean(user),
  })
  const prefsQuery = useQuery({
    queryKey: ['notification-preferences', user?.id],
    queryFn: () => fetchNotificationPreferences(user!.id),
    enabled: Boolean(user),
  })
  const deliveriesQuery = useQuery({
    queryKey: ['notification-deliveries'],
    queryFn: () => fetchNotificationDeliveries(20),
    enabled: Boolean(user),
  })
  const settingsQuery = useQuery({
    queryKey: ['admin-settings'],
    queryFn: fetchAdminSettings,
    enabled: Boolean(user),
  })

  useEffect(() => {
    if (!user) return
    const client = supabase
      .channel(`admin-notification-center:${user.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notifications',
          filter: `recipient_id=eq.${user.id}`,
        },
        () => {
          void queryClient.invalidateQueries({ queryKey: ['admin-notifications', user.id] })
          void queryClient.invalidateQueries({ queryKey: ['notifications', user.id] })
          void queryClient.invalidateQueries({ queryKey: ['admin-nav-counts'] })
        },
      )
      .subscribe()
    return () => {
      void supabase.removeChannel(client)
    }
  }, [queryClient, user])

  const prefs = prefsQuery.data
  const effectivePrefs: Pick<
    NotificationPreferenceRow,
    'sound_enabled' | 'browser_enabled' | 'in_app' | 'telegram' | 'webhook' | 'email'
  > = {
    sound_enabled: prefs?.sound_enabled ?? false,
    browser_enabled: prefs?.browser_enabled ?? false,
    in_app: prefs?.in_app ?? true,
    telegram: prefs?.telegram ?? true,
    webhook: prefs?.webhook ?? true,
    email: prefs?.email ?? false,
  }

  const savePrefsMutation = useMutation({
    mutationFn: (patch: Partial<typeof effectivePrefs>) =>
      saveNotificationPreferences(user!.id, patch),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['notification-preferences', user?.id] })
      toast.success(t('adminApp.notifications.saved'))
    },
    onError: () => toast.error(t('adminApp.notifications.saveFailed')),
  })

  const channelsSetting = settingsQuery.data?.find((row) => row.key === 'notification_channels')
  const ownerChannels = readChannels(channelsSetting?.value)

  const saveChannelsMutation = useMutation({
    mutationFn: (next: OwnerChannels) =>
      saveAdminSetting('notification_channels', next as unknown as Json),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin-settings'] })
      await queryClient.invalidateQueries({ queryKey: ['notification-channels'] })
      toast.success(t('adminApp.notifications.saved'))
    },
    onError: () => toast.error(t('adminApp.notifications.saveFailed')),
  })

  const markReadMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('notifications')
        .update({ read_at: new Date().toISOString() })
        .eq('id', id)
        .eq('recipient_id', user!.id)
      if (error) throw error
    },
    onMutate: async (id) => {
      const key = ['admin-notifications', user?.id] as const
      await queryClient.cancelQueries({ queryKey: key })
      const previous = queryClient.getQueryData<NotificationRow[]>(key)
      queryClient.setQueryData<NotificationRow[]>(key, (old) =>
        (old ?? []).map((item) =>
          item.id === id ? { ...item, read_at: item.read_at ?? new Date().toISOString() } : item,
        ),
      )
      return { previous, key }
    },
    onError: (_error, _id, context) => {
      if (context?.previous) queryClient.setQueryData(context.key, context.previous)
      toast.error(t('adminApp.notifications.markReadFailed'))
    },
    onSettled: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-notifications', user?.id] }),
        queryClient.invalidateQueries({ queryKey: ['notifications', user?.id] }),
        queryClient.invalidateQueries({ queryKey: ['admin-nav-counts'] }),
      ])
    },
  })

  const markAllMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from('notifications')
        .update({ read_at: new Date().toISOString() })
        .eq('recipient_id', user!.id)
        .is('read_at', null)
      if (error) throw error
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-notifications', user?.id] }),
        queryClient.invalidateQueries({ queryKey: ['notifications', user?.id] }),
        queryClient.invalidateQueries({ queryKey: ['admin-nav-counts'] }),
      ])
      toast.success(t('adminApp.notifications.allRead'))
    },
    onError: () => toast.error(t('adminApp.notifications.markAllFailed')),
  })

  const testMutation = useMutation({
    mutationFn: sendTestNotification,
    onSuccess: async (result) => {
      setTestResult(result)
      toast.success(t('adminApp.notifications.testSuccess'))
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['notification-deliveries'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-notifications', user?.id] }),
        queryClient.invalidateQueries({ queryKey: ['notifications', user?.id] }),
        queryClient.invalidateQueries({ queryKey: ['admin-nav-counts'] }),
      ])
    },
    onError: () => toast.error(t('adminApp.notifications.testFailed')),
  })

  const allNotifications = useMemo(() => notificationsQuery.data ?? [], [notificationsQuery.data])
  const filtered = useMemo(() => {
    return allNotifications.filter((item) => {
      if (unreadOnly && item.read_at) return false
      if (typeFilter !== 'all' && item.type !== typeFilter) return false
      return true
    })
  }, [allNotifications, typeFilter, unreadOnly])
  const unreadCount = allNotifications.filter((item) => !item.read_at).length

  function toggleBrowser(enabled: boolean) {
    if (!enabled) {
      savePrefsMutation.mutate({ browser_enabled: false })
      return
    }
    if (!('Notification' in window)) {
      toast.error(t('adminApp.notifications.browserUnsupported'))
      return
    }
    void Notification.requestPermission().then((permission) => {
      if (permission === 'granted') {
        savePrefsMutation.mutate({ browser_enabled: true })
        toast.success(t('adminApp.notifications.browserGranted'))
      } else {
        toast.info(t('adminApp.notifications.browserDenied'))
      }
    })
  }

  function typeLabel(type: string): string {
    return NOTIFICATION_TYPES.includes(type as (typeof NOTIFICATION_TYPES)[number])
      ? t(`adminApp.notifications.types.${type}`)
      : t('adminApp.notifications.typeOther')
  }

  function deliveryLink(item: NotificationRow): string {
    return item.link?.startsWith('/') && !item.link.startsWith('//') ? item.link : '/admin'
  }

  return (
    <div className="space-y-6">
      <header>
        <h2 className="text-2xl font-semibold tracking-tight">{t('adminApp.notifications.title')}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t('adminApp.notifications.subtitle')}</p>
      </header>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <section className="min-w-0 rounded-card border border-line bg-card p-4 sm:p-5" aria-labelledby="notifications-list-heading">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 id="notifications-list-heading" className="text-lg font-semibold">{t('adminApp.notifications.title')}</h3>
              <p className="mt-1 text-xs text-muted-foreground">{t('adminApp.notifications.unreadBadge', { count: unreadCount })}</p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              className="min-h-11"
              disabled={unreadCount === 0 || markAllMutation.isPending}
              onClick={() => markAllMutation.mutate()}
            >
              <CheckCheck aria-hidden="true" className="size-4" />
              {t('adminApp.notifications.markAllRead')}
            </Button>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <AdminField label={t('adminApp.notifications.typeFilter')}>
              <select
                value={typeFilter}
                onChange={(event) => setTypeFilter(event.target.value)}
                className={adminInputClass}
              >
                <option value="all">{t('adminApp.notifications.allTypes')}</option>
                {NOTIFICATION_TYPES.map((type) => (
                  <option key={type} value={type}>{typeLabel(type)}</option>
                ))}
              </select>
            </AdminField>
            <div className="flex items-end pb-1">
              <div className="flex min-h-11 items-center gap-3">
                <AdminToggle
                  checked={unreadOnly}
                  onChange={setUnreadOnly}
                  label={t('adminApp.notifications.unreadOnly')}
                />
                <span className="text-sm">{t('adminApp.notifications.unreadOnly')}</span>
              </div>
            </div>
          </div>
          <div className="mt-4">
            <AdminQueryState
              loading={notificationsQuery.isPending}
              error={notificationsQuery.isError}
              empty={filtered.length === 0}
              onRetry={() => void notificationsQuery.refetch()}
              emptyTitle={allNotifications.length === 0 ? t('adminApp.notifications.emptyTitle') : t('adminApp.notifications.noMatch')}
              emptyHint={allNotifications.length === 0 ? t('adminApp.notifications.emptyHint') : undefined}
            >
              <ul className="space-y-2">
                {filtered.map((item) => (
                  <li
                    key={item.id}
                    className={`rounded-card border p-3 sm:p-4 ${item.read_at ? 'border-line bg-background/40' : 'border-primary/35 bg-background'}`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          {!item.read_at ? <span aria-hidden="true" className="size-2 rounded-full bg-accent" /> : null}
                          <p className="font-medium">{notificationTitle(item, locale)}</p>
                          <AdminBadge tone={item.read_at ? 'neutral' : 'violet'}>{typeLabel(item.type)}</AdminBadge>
                        </div>
                        {item.body ? <p className="mt-1 text-sm text-muted-foreground">{item.body}</p> : null}
                        <time className="mt-1 block text-xs text-muted-foreground">
                          {formatDate(item.created_at, locale)}
                        </time>
                      </div>
                      <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                        {!item.read_at ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="min-h-11"
                            disabled={markReadMutation.isPending}
                            onClick={() => markReadMutation.mutate(item.id)}
                          >
                            {t('adminApp.notifications.markRead')}
                          </Button>
                        ) : null}
                        <Button asChild size="sm" variant="secondary" className="min-h-11">
                          <Link
                            to={deliveryLink(item)}
                            onClick={() => {
                              if (!item.read_at) markReadMutation.mutate(item.id)
                            }}
                          >
                            {t('adminApp.notifications.goTo')}
                          </Link>
                        </Button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </AdminQueryState>
          </div>
        </section>

        <div className="min-w-0 space-y-6">
          <section className="rounded-card border border-line bg-card p-4 sm:p-5" aria-labelledby="notification-prefs-heading">
            <div className="flex items-start gap-2">
              <Settings2 aria-hidden="true" className="mt-1 size-4 shrink-0 text-accent-text" />
              <div>
                <h3 id="notification-prefs-heading" className="text-lg font-semibold">{t('adminApp.notifications.preferences')}</h3>
                <p className="mt-1 text-xs text-muted-foreground">{t('adminApp.notifications.prefsHint')}</p>
              </div>
            </div>
            <div className="mt-4 space-y-3">
              <PrefRow
                label={t('adminApp.notifications.sound')}
                hint={t('adminApp.notifications.soundHint')}
                checked={effectivePrefs.sound_enabled}
                disabled={savePrefsMutation.isPending}
                onChange={(checked) => {
                  if (checked) playNotificationTone()
                  savePrefsMutation.mutate({ sound_enabled: checked })
                }}
              />
              <PrefRow
                label={t('adminApp.notifications.browser')}
                hint={`${t('adminApp.notifications.browserHint')} ${t('adminApp.notifications.browserPermissionHint')}`}
                checked={effectivePrefs.browser_enabled}
                disabled={savePrefsMutation.isPending}
                onChange={toggleBrowser}
              />
              <div className="border-t border-line pt-3">
                <p className="text-sm font-semibold">{t('adminApp.notifications.channels')}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {t('adminApp.notifications.channelsHint')}
                </p>
              </div>
              {CHANNELS.map((channel) => (
                <PrefRow
                  key={channel}
                  label={t(`adminApp.notifications.channel${channel === 'in_app' ? 'InApp' : channel.charAt(0).toUpperCase() + channel.slice(1)}`)}
                  checked={effectivePrefs[channel]}
                  disabled={savePrefsMutation.isPending}
                  onChange={(checked) => savePrefsMutation.mutate({ [channel]: checked })}
                />
              ))}
            </div>
          </section>

          <section className="rounded-card border border-line bg-card p-4 sm:p-5" aria-labelledby="owner-channels-heading">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 id="owner-channels-heading" className="text-lg font-semibold">{t('adminApp.notifications.channels')}</h3>
                <p className="mt-1 text-xs text-muted-foreground">{t('adminApp.notifications.channelsHint')}</p>
              </div>
            </div>
            <div className="mt-4 space-y-3">
              {(['in_app', 'telegram', 'webhook', 'email'] as const).map((channel) => (
                <PrefRow
                  key={channel}
                  label={t(`adminApp.notifications.channel${channel === 'in_app' ? 'InApp' : channel.charAt(0).toUpperCase() + channel.slice(1)}`)}
                  checked={ownerChannels[channel]}
                  disabled={saveChannelsMutation.isPending || settingsQuery.isError}
                  onChange={(checked) => saveChannelsMutation.mutate({ ...ownerChannels, [channel]: checked })}
                />
              ))}
              <PrefRow
                label={t('adminApp.settings.channelSound')}
                checked={ownerChannels.sound}
                disabled={saveChannelsMutation.isPending || settingsQuery.isError}
                onChange={(checked) => saveChannelsMutation.mutate({ ...ownerChannels, sound: checked })}
              />
            </div>
            <p className="mt-3 text-xs text-muted-foreground">{t('adminApp.notifications.externalNote')}</p>
          </section>

          <section className="rounded-card border border-line bg-card p-4 sm:p-5" aria-labelledby="test-notification-heading">
            <div className="flex items-start gap-2">
              <FlaskConical aria-hidden="true" className="mt-1 size-4 shrink-0 text-accent-text" />
              <div className="min-w-0">
                <h3 id="test-notification-heading" className="text-lg font-semibold">{t('adminApp.notifications.testTitle')}</h3>
                <p className="mt-1 text-xs text-muted-foreground">{t('adminApp.notifications.testHint')}</p>
              </div>
            </div>
            <Button
              type="button"
              className="mt-4 min-h-11 w-full sm:w-auto"
              disabled={testMutation.isPending}
              onClick={() => testMutation.mutate()}
            >
              <BellRing aria-hidden="true" className="size-4" />
              {testMutation.isPending ? t('adminApp.notifications.sendingTest') : t('adminApp.notifications.sendTest')}
            </Button>
            {testResult ? (
              <div className="mt-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold">{t('adminApp.notifications.testResult')}</p>
                  <p className="text-xs text-muted-foreground">{t('adminApp.notifications.testResultHint')}</p>
                </div>
                <div className="mt-2 overflow-x-auto">
                  <table className="w-full min-w-[22rem] text-start text-sm">
                    <thead>
                      <tr className="border-b border-line text-xs text-muted-foreground">
                        <th scope="col" className="py-2 pe-2 text-start font-medium">{t('adminApp.notifications.channelResult')}</th>
                        <th scope="col" className="py-2 pe-2 text-start font-medium">{t('adminApp.notifications.result')}</th>
                        <th scope="col" className="py-2 text-start font-medium">{t('adminApp.notifications.reason')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {CHANNELS.map((channel) => {
                        const outcome = testResult.channels[channel]
                        return (
                          <tr key={channel} className="border-b border-line last:border-0">
                            <th scope="row" className="py-2 pe-2 text-start font-medium">
                              {t(`adminApp.notifications.channel${channel === 'in_app' ? 'InApp' : channel.charAt(0).toUpperCase() + channel.slice(1)}`)}
                            </th>
                            <td className="py-2 pe-2">
                              <AdminBadge tone={outcome.status === 'sent' ? 'success' : outcome.status === 'failed' ? 'danger' : 'neutral'}>
                                {t(`adminApp.notifications.${outcome.status}`)}
                              </AdminBadge>
                            </td>
                            <td className="py-2 text-xs text-muted-foreground">
                              {outcome.status === 'sent' ? '—' : (reasonLabel(outcome.reason, t) || '—')}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null}
          </section>
        </div>
      </div>

      <section className="rounded-card border border-line bg-card p-4 sm:p-5" aria-labelledby="deliveries-heading">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 id="deliveries-heading" className="text-lg font-semibold">{t('adminApp.notifications.deliveries')}</h3>
            <p className="mt-1 text-xs text-muted-foreground">{t('adminApp.notifications.deliveriesHint')}</p>
          </div>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="min-h-11"
            onClick={() => void deliveriesQuery.refetch()}
            aria-label={t('adminApp.notifications.deliveries')}
          >
            <RefreshCw aria-hidden="true" className={deliveriesQuery.isFetching ? 'size-4 animate-spin motion-reduce:animate-none' : 'size-4'} />
          </Button>
        </div>
        <div className="mt-3">
          <AdminQueryState
            loading={deliveriesQuery.isPending}
            error={deliveriesQuery.isError}
            empty={(deliveriesQuery.data ?? []).length === 0}
            onRetry={() => void deliveriesQuery.refetch()}
            emptyTitle={t('adminApp.notifications.deliveriesEmpty')}
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[36rem] text-sm">
                <thead>
                  <tr className="border-b border-line text-xs text-muted-foreground">
                    <th scope="col" className="py-2 pe-3 text-start font-medium">{t('adminApp.notifications.deliveryTime')}</th>
                    <th scope="col" className="py-2 pe-3 text-start font-medium">{t('adminApp.notifications.deliveryChannel')}</th>
                    <th scope="col" className="py-2 pe-3 text-start font-medium">{t('adminApp.notifications.deliveryStatus')}</th>
                    <th scope="col" className="py-2 pe-3 text-start font-medium">{t('adminApp.notifications.deliveryContext')}</th>
                    <th scope="col" className="py-2 text-start font-medium">{t('adminApp.notifications.deliveryError')}</th>
                  </tr>
                </thead>
                <tbody>
                  {(deliveriesQuery.data ?? []).map((delivery) => (
                    <tr key={delivery.id} className="border-b border-line last:border-0">
                      <td className="whitespace-nowrap py-2 pe-3 text-xs text-muted-foreground">
                        {formatDate(delivery.created_at, locale)}
                      </td>
                      <td className="py-2 pe-3">{delivery.channel}</td>
                      <td className="py-2 pe-3">
                        <AdminBadge tone={delivery.status === 'sent' ? 'success' : delivery.status === 'failed' ? 'danger' : 'neutral'}>
                          {t(`adminApp.notifications.${delivery.status}`)}
                        </AdminBadge>
                      </td>
                      <td className="py-2 pe-3 text-xs text-muted-foreground">
                        {delivery.context === 'test'
                          ? t('adminApp.notifications.contextTest')
                          : delivery.context === 'owner'
                            ? t('adminApp.notifications.contextOwner')
                            : (delivery.context ?? '—')}
                      </td>
                      <td className="py-2 text-xs text-muted-foreground" dir="ltr">
                        {delivery.error_code ? (reasonLabel(delivery.error_code, t) || delivery.error_code) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </AdminQueryState>
        </div>
      </section>
    </div>
  )
}

function PrefRow({
  label,
  hint,
  checked,
  disabled,
  onChange,
}: {
  label: string
  hint?: string
  checked: boolean
  disabled?: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-sm font-medium">{label}</p>
        {hint ? <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p> : null}
      </div>
      <AdminToggle checked={checked} onChange={onChange} label={label} disabled={disabled} />
    </div>
  )
}
