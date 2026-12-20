import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bell, CheckCheck, Volume2, VolumeX } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'

import { useAuth } from '@/hooks/use-auth'
import { supabase } from '@/lib/supabase/client'

interface NotificationItem {
  id: string
  user_id: string
  recipient_id: string
  type: string
  title: string
  title_ar: string
  title_en: string
  body: string
  link: string | null
  read_at: string | null
  created_at: string
}

interface NotificationChannels {
  in_app: boolean
  sound: boolean
}

function isNotificationChannels(value: unknown): value is NotificationChannels {
  return typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    'in_app' in value &&
    'sound' in value &&
    typeof value.in_app === 'boolean' &&
    typeof value.sound === 'boolean'
}

function playNotificationTone(): void {
  const AudioContextClass = window.AudioContext
  if (!AudioContextClass) return
  const context = new AudioContextClass()
  const oscillator = context.createOscillator()
  const gain = context.createGain()
  oscillator.frequency.value = 740
  gain.gain.value = 0.035
  oscillator.connect(gain)
  gain.connect(context.destination)
  oscillator.start()
  oscillator.stop(context.currentTime + 0.12)
  oscillator.onended = () => void context.close()
}

export function NotificationBell({ admin = false }: { admin?: boolean }) {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [soundPreference, setSoundPreference] = useState<{
    userId: string
    enabled: boolean
  } | null>(() => {
    if (!user) return null
    try {
      const stored = localStorage.getItem(`arcorbit-notification-sound:${user.id}`)
      return stored === null
        ? null
        : { userId: user.id, enabled: stored === 'true' }
    } catch {
      return null
    }
  })
  const queryKey = useMemo(() => ['notifications', user?.id] as const, [user?.id])
  const notificationsQuery = useQuery({
    queryKey,
    queryFn: async () => {
      if (!user) return []
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('recipient_id', user.id)
        .order('created_at', { ascending: false })
        .limit(30)
      if (error) throw error
      return data as NotificationItem[]
    },
    enabled: Boolean(user),
    refetchOnReconnect: true,
  })
  const channelsQuery = useQuery({
    queryKey: ['notification-channels'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('site_settings')
        .select('value')
        .eq('key', 'notification_channels')
        .maybeSingle()
      if (error) throw error
      return data?.value
    },
    enabled: Boolean(user),
    staleTime: 60_000,
  })
  const channels = channelsQuery.data
  const inAppEnabled = isNotificationChannels(channels) ? channels.in_app : true
  const defaultSound = isNotificationChannels(channels) && channels.sound
  const soundEnabled = user && soundPreference?.userId === user.id
    ? soundPreference.enabled
    : defaultSound

  useEffect(() => {
    if (!user || !inAppEnabled) return

    const client = supabase
      .channel(`notifications:${user.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notifications',
          filter: `recipient_id=eq.${user.id}`,
        },
        (payload) => {
          void queryClient.invalidateQueries({ queryKey })
          if (payload.eventType !== 'INSERT') return
          const item = payload.new as Partial<NotificationItem>
          const title = i18n.resolvedLanguage === 'ar'
            ? item.title_ar || item.title
            : item.title_en || item.title
          if (title) toast.info(title)
          if (soundEnabled) playNotificationTone()
          if ('Notification' in window && Notification.permission === 'granted' && title) {
            new Notification(title)
          }
        },
      )

    if (admin) {
      for (const table of ['project_requests', 'messages', 'idea_submissions'] as const) {
        client.on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table },
          () => void queryClient.invalidateQueries({ queryKey }),
        )
      }
    }

    client.subscribe()
    return () => {
      void supabase.removeChannel(client)
    }
  }, [admin, i18n.resolvedLanguage, inAppEnabled, queryClient, queryKey, soundEnabled, user])

  const markReadMutation = useMutation({
    mutationFn: async (id: string) => {
      if (!user) throw new Error('Authentication is required.')
      const { error } = await supabase
        .from('notifications')
        .update({ read_at: new Date().toISOString() })
        .eq('id', id)
        .eq('recipient_id', user.id)
      if (error) throw error
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey })
    },
    onError: () => toast.error(t('notifications.actionError')),
  })
  const unreadNotifications = useMemo(
    () => (notificationsQuery.data ?? []).filter((item) => !item.read_at),
    [notificationsQuery.data],
  )
  const markAllReadMutation = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error('Authentication is required.')
      const { error } = await supabase
        .from('notifications')
        .update({ read_at: new Date().toISOString() })
        .eq('recipient_id', user.id)
        .is('read_at', null)
      if (error) throw error
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey })
      toast.success(t('notifications.allRead'))
    },
    onError: () => toast.error(t('notifications.actionError')),
  })

  if (!user || !inAppEnabled) return null

  function toggleSound() {
    if (!user) return
    const next = !soundEnabled
    setSoundPreference({ userId: user.id, enabled: next })
    try {
      localStorage.setItem(`arcorbit-notification-sound:${user.id}`, String(next))
    } catch {
      toast.error(t('notifications.actionError'))
    }
  }

  function enableBrowserNotifications() {
    if (!('Notification' in window)) {
      toast.error(t('notifications.browserUnavailable'))
      return
    }
    void Notification.requestPermission().then((permission) => {
      toast.info(t(permission === 'granted' ? 'notifications.browserEnabled' : 'notifications.browserBlocked'))
    })
  }

  const locale = i18n.resolvedLanguage === 'ar' ? 'ar' : 'en'

  return (
    <div className="relative">
      <button
        type="button"
        aria-label={t('notifications.open', { count: unreadNotifications.length })}
        aria-expanded={open}
        aria-controls="notification-menu"
        onClick={() => setOpen((value) => !value)}
        className="relative inline-flex size-10 items-center justify-center rounded-button border border-line bg-card text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Bell aria-hidden="true" className="size-4" />
        {unreadNotifications.length > 0 ? (
          <span
            aria-live="polite"
            className="absolute -end-1 -top-1 inline-flex min-w-5 items-center justify-center rounded-full bg-gate-violet px-1 text-[10px] font-bold text-white"
          >
            {unreadNotifications.length > 99 ? '99+' : unreadNotifications.length}
          </span>
        ) : null}
      </button>
      {open ? (
        <section
          id="notification-menu"
          aria-label={t('notifications.title')}
          className="absolute end-0 top-full z-[90] mt-2 w-[min(90vw,23rem)] rounded-card border border-line bg-card p-3 text-start shadow-xl"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-semibold">{t('notifications.title')}</h2>
            <button
              type="button"
              onClick={() => markAllReadMutation.mutate()}
              disabled={unreadNotifications.length === 0 || markAllReadMutation.isPending}
              className="inline-flex items-center gap-1 rounded-button px-2 py-1 text-xs text-accent-text hover:bg-card-strong disabled:opacity-50"
            >
              <CheckCheck aria-hidden="true" className="size-3.5" />
              {t('notifications.markAllRead')}
            </button>
          </div>
          <div className="mt-2 flex items-center justify-between border-t border-line pt-2">
            <button
              type="button"
              onClick={toggleSound}
              aria-pressed={soundEnabled}
              className="inline-flex items-center gap-1 rounded-button px-2 py-1 text-xs text-muted-foreground hover:text-foreground"
            >
              {soundEnabled ? <Volume2 aria-hidden="true" className="size-3.5" /> : <VolumeX aria-hidden="true" className="size-3.5" />}
              {t(soundEnabled ? 'notifications.soundOn' : 'notifications.soundOff')}
            </button>
            <button
              type="button"
              onClick={enableBrowserNotifications}
              className="rounded-button px-2 py-1 text-xs text-accent-text hover:bg-card-strong"
            >
              {t('notifications.browserAlerts')}
            </button>
          </div>
          {notificationsQuery.isError ? (
            <p role="alert" className="mt-3 text-sm text-glow">{t('notifications.loadError')}</p>
          ) : notificationsQuery.isPending ? (
            <p role="status" className="mt-3 text-sm text-muted-foreground">{t('content.loading')}</p>
          ) : notificationsQuery.data?.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">{t('notifications.empty')}</p>
          ) : (
            <ul className="mt-2 max-h-80 space-y-1 overflow-y-auto">
              {(notificationsQuery.data ?? []).map((item) => {
                const title = locale === 'ar' ? item.title_ar || item.title : item.title_en || item.title
                const link = item.link?.startsWith('/') && !item.link.startsWith('//')
                  ? item.link
                  : admin ? '/admin' : '/portal'
                return (
                  <li key={item.id}>
                    <Link
                      to={link}
                      onClick={() => {
                        setOpen(false)
                        if (!item.read_at) markReadMutation.mutate(item.id)
                      }}
                      className={`block rounded-button p-3 text-sm hover:bg-card-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${item.read_at ? 'text-muted-foreground' : 'text-foreground'}`}
                    >
                      <span className="flex items-start justify-between gap-2">
                        <span className="font-medium">{title}</span>
                        {!item.read_at ? <span className="mt-1 size-2 shrink-0 rounded-full bg-cyan" /> : null}
                      </span>
                      {item.body ? <span className="mt-1 block text-xs text-muted-foreground">{item.body}</span> : null}
                      <time className="mt-1 block text-[11px] text-muted-foreground">
                        {new Date(item.created_at).toLocaleString(locale)}
                      </time>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      ) : null}
    </div>
  )
}
