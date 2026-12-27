import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bell, CheckCheck, Settings2, Volume2, VolumeX } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'

import { formatDate } from '@/lib/format'
import { useAuth } from '@/hooks/use-auth'
import {
  fetchNotificationPreferences,
  saveNotificationPreferences,
} from '@/lib/supabase/admin'
import { supabase } from '@/lib/supabase/client'
import type { NotificationPreferenceRow, NotificationRow } from '@/lib/supabase/database.types'

export function playNotificationTone(): void {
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

export function notificationTitle(item: Pick<NotificationRow, 'title' | 'title_ar' | 'title_en'>, locale: string): string {
  return locale === 'ar'
    ? item.title_ar || item.title
    : item.title_en || item.title
}

function usePortalSoundPreference(userId: string | undefined) {
  const [enabled, setEnabled] = useState(false)
  useEffect(() => {
    if (!userId) return
    try {
      setEnabled(localStorage.getItem(`arcorbit-notification-sound:${userId}`) === 'true')
    } catch {
      setEnabled(false)
    }
  }, [userId])
  return [enabled, setEnabled] as const
}

export function NotificationBell({
  admin = false,
  onOpenAll,
}: {
  admin?: boolean
  onOpenAll?: () => void
}) {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const locale = i18n.resolvedLanguage === 'ar' ? 'ar' : 'en'
  const queryKey = useMemo(() => ['notifications', user?.id] as const, [user?.id])

  const [portalSound, setPortalSound] = usePortalSoundPreference(user?.id)

  const prefsQuery = useQuery({
    queryKey: ['notification-preferences', user?.id],
    queryFn: () => fetchNotificationPreferences(user!.id),
    enabled: Boolean(user) && admin,
  })
  const prefs: NotificationPreferenceRow | null | undefined = prefsQuery.data
  const soundEnabled = admin ? (prefs?.sound_enabled ?? false) : portalSound
  const browserEnabled = admin ? (prefs?.browser_enabled ?? false) : false
  const inAppEnabled = admin ? (prefs?.in_app ?? true) : true

  const notificationsQuery = useQuery({
    queryKey,
    queryFn: async () => {
      if (!user) return []
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('recipient_id', user.id)
        .order('created_at', { ascending: false })
        .limit(admin ? 10 : 30)
      if (error) throw error
      return (data ?? []) as NotificationRow[]
    },
    enabled: Boolean(user) && inAppEnabled,
    refetchOnReconnect: true,
  })

  const savePrefsMutation = useMutation({
    mutationFn: (patch: Partial<Pick<NotificationPreferenceRow, 'sound_enabled' | 'browser_enabled'>>) =>
      saveNotificationPreferences(user!.id, patch),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['notification-preferences', user?.id] })
    },
    onError: () => toast.error(t('adminApp.notifications.saveFailed')),
  })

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
          void queryClient.invalidateQueries({ queryKey: ['admin-notifications', user.id] })
          void queryClient.invalidateQueries({ queryKey: ['admin-nav-counts'] })
          if (payload.eventType !== 'INSERT') return
          const item = payload.new as Partial<NotificationRow>
          const title = notificationTitle(
            {
              title: item.title ?? '',
              title_ar: item.title_ar ?? '',
              title_en: item.title_en ?? '',
            },
            locale,
          )
          if (title) toast.info(title)
          if (soundEnabled) playNotificationTone()
          if (
            browserEnabled &&
            'Notification' in window &&
            Notification.permission === 'granted' &&
            title
          ) {
            try {
              new Notification(title, { body: item.body || undefined })
            } catch {
              // Some browsers block notifications in this context.
            }
          }
        },
      )
    if (admin) {
      for (const table of ['project_requests', 'messages', 'idea_submissions', 'contact_messages'] as const) {
        client.on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table },
          () => void queryClient.invalidateQueries({ queryKey: ['admin-nav-counts'] }),
        )
      }
    }
    client.subscribe()
    return () => {
      void supabase.removeChannel(client)
    }
  }, [admin, browserEnabled, inAppEnabled, locale, queryClient, queryKey, soundEnabled, user])

  useEffect(() => {
    if (!open) return
    function handlePointer(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setOpen(false)
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', handlePointer)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('mousedown', handlePointer)
      document.removeEventListener('keydown', handleKey)
    }
  }, [open])

  const unreadNotifications = useMemo(
    () => (notificationsQuery.data ?? []).filter((item) => !item.read_at),
    [notificationsQuery.data],
  )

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
      await Promise.all([
        queryClient.invalidateQueries({ queryKey }),
        queryClient.invalidateQueries({ queryKey: ['admin-notifications', user?.id] }),
        queryClient.invalidateQueries({ queryKey: ['admin-nav-counts'] }),
      ])
    },
    onError: () => toast.error(t('adminApp.notifications.markReadFailed')),
  })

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
      await Promise.all([
        queryClient.invalidateQueries({ queryKey }),
        queryClient.invalidateQueries({ queryKey: ['admin-notifications', user?.id] }),
        queryClient.invalidateQueries({ queryKey: ['admin-nav-counts'] }),
      ])
      toast.success(t('adminApp.notifications.allRead'))
    },
    onError: () => toast.error(t('adminApp.notifications.markAllFailed')),
  })

  if (!user || !inAppEnabled) return null

  function toggleSound() {
    if (!user) return
    if (admin) {
      savePrefsMutation.mutate({ sound_enabled: !soundEnabled })
      return
    }
    const next = !soundEnabled
    setPortalSound(next)
    try {
      localStorage.setItem(`arcorbit-notification-sound:${user.id}`, String(next))
    } catch {
      toast.error(t('adminApp.notifications.saveFailed'))
    }
  }

  function enableBrowserNotifications() {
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

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        aria-label={t('adminApp.notifications.open', { count: unreadNotifications.length })}
        aria-expanded={open}
        aria-controls="notification-menu"
        onClick={() => setOpen((value) => !value)}
        className="relative inline-flex size-11 items-center justify-center rounded-button border border-line bg-card text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Bell aria-hidden="true" className="size-4" />
        {unreadNotifications.length > 0 ? (
          <span
            aria-live="polite"
            className="absolute -end-1 -top-1 inline-flex min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold leading-5 text-primary-foreground"
          >
            {unreadNotifications.length > 99 ? '99+' : unreadNotifications.length}
          </span>
        ) : null}
      </button>
      {open ? (
        <section
          id="notification-menu"
          aria-label={t('adminApp.notifications.title')}
          className="fixed inset-x-3 top-16 z-[90] rounded-card border border-line bg-card p-3 text-start shadow-xl sm:absolute sm:inset-x-auto sm:end-0 sm:top-full sm:mt-2 sm:w-[min(90vw,23rem)]"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-semibold">{t('adminApp.notifications.title')}</h2>
            <button
              type="button"
              onClick={() => markAllReadMutation.mutate()}
              disabled={unreadNotifications.length === 0 || markAllReadMutation.isPending}
              className="inline-flex min-h-9 items-center gap-1 rounded-button px-2 py-1 text-xs text-accent-text hover:bg-card-strong disabled:opacity-50"
            >
              <CheckCheck aria-hidden="true" className="size-3.5" />
              {t('adminApp.notifications.markAllRead')}
            </button>
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2">
            <button
              type="button"
              onClick={toggleSound}
              aria-pressed={soundEnabled}
              className="inline-flex min-h-9 items-center gap-1 rounded-button px-2 py-1 text-xs text-muted-foreground hover:text-foreground"
            >
              {soundEnabled ? <Volume2 aria-hidden="true" className="size-3.5" /> : <VolumeX aria-hidden="true" className="size-3.5" />}
              {t(soundEnabled ? 'adminApp.notifications.soundOn' : 'adminApp.notifications.soundOff')}
            </button>
            <button
              type="button"
              onClick={enableBrowserNotifications}
              className="min-h-9 rounded-button px-2 py-1 text-xs text-accent-text hover:bg-card-strong"
            >
              {t('adminApp.notifications.browserEnable')}
            </button>
          </div>
          {notificationsQuery.isError ? (
            <p role="alert" className="mt-3 text-sm text-danger">{t('adminApp.notifications.loadError')}</p>
          ) : notificationsQuery.isPending ? (
            <p role="status" className="mt-3 text-sm text-muted-foreground">{t('adminApp.loading')}</p>
          ) : notificationsQuery.data?.length === 0 ? (
            <div className="mt-3">
              <p className="text-sm font-medium">{t('adminApp.notifications.emptyTitle')}</p>
              <p className="mt-1 text-xs text-muted-foreground">{t('adminApp.notifications.emptyHint')}</p>
            </div>
          ) : (
            <ul className="mt-2 max-h-80 space-y-1 overflow-y-auto">
              {(notificationsQuery.data ?? []).map((item) => {
                const title = notificationTitle(item, locale)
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
                      className={`block min-h-11 rounded-button p-3 text-sm hover:bg-card-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${item.read_at ? 'text-muted-foreground' : 'text-foreground'}`}
                    >
                      <span className="flex items-start justify-between gap-2">
                        <span className="font-medium">{title}</span>
                        {!item.read_at ? <span aria-hidden="true" className="mt-1 size-2 shrink-0 rounded-full bg-accent" /> : null}
                      </span>
                      {item.body ? <span className="mt-1 block text-xs text-muted-foreground">{item.body}</span> : null}
                      <time className="mt-1 block text-[11px] text-muted-foreground">
                        {formatDate(item.created_at, locale)}
                      </time>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
          {admin ? (
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2">
              <button
                type="button"
                onClick={() => {
                  setOpen(false)
                  onOpenAll?.()
                }}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-button px-2 text-xs font-semibold text-accent-text hover:bg-card-strong"
              >
                <Settings2 aria-hidden="true" className="size-3.5" />
                {t('adminApp.notifications.viewAll')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpen(false)
                  onOpenAll?.()
                }}
                className="min-h-10 rounded-button px-2 text-xs text-muted-foreground hover:text-foreground"
              >
                {t('adminApp.notifications.preferences')}
              </button>
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  )
}
