import { useQuery } from '@tanstack/react-query'
import {
  AlertTriangle,
  Bell,
  Briefcase,
  ChevronDown,
  ExternalLink,
  FileText,
  FolderKanban,
  HeartPulse,
  Images,
  Inbox,
  LayoutDashboard,
  LogOut,
  Mail,
  MessageSquare,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  Quote,
  Search,
  Settings,
  User,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

import { AdminModal, AdminSkeleton } from '@/components/admin/admin-ui'
import { Logo } from '@/components/brand/logo'
import { NotificationBell } from '@/components/notifications/notification-bell'
import { LanguageToggle } from '@/components/ui/language-toggle'
import { ThemeToggle } from '@/components/ui/theme-toggle'
import { cn } from '@/lib/utils'
import { fetchAdminSearch, type AdminNavCounts } from '@/lib/supabase/admin'
import { supabase } from '@/lib/supabase/client'

export type AdminNavGroup = 'overview' | 'work' | 'content' | 'system'

export interface AdminNavItem {
  id: string
  label: string
  group: AdminNavGroup
  icon: LucideIcon
}

export const ADMIN_NAV_GROUPS: AdminNavGroup[] = ['overview', 'work', 'content', 'system']

export const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  { id: 'overview', label: 'adminApp.nav.overview', group: 'overview', icon: LayoutDashboard },
  { id: 'leads', label: 'adminApp.nav.leads', group: 'work', icon: Inbox },
  { id: 'clients', label: 'adminApp.nav.clients', group: 'work', icon: Users },
  { id: 'projects', label: 'adminApp.nav.projects', group: 'work', icon: FolderKanban },
  { id: 'messages', label: 'adminApp.nav.messages', group: 'work', icon: MessageSquare },
  { id: 'contact_messages', label: 'adminApp.nav.contact_messages', group: 'work', icon: Mail },
  { id: 'services', label: 'adminApp.nav.services', group: 'content', icon: Briefcase },
  { id: 'portfolio_items', label: 'adminApp.nav.portfolio_items', group: 'content', icon: Images },
  { id: 'blog_posts', label: 'adminApp.nav.blog_posts', group: 'content', icon: FileText },
  { id: 'testimonials', label: 'adminApp.nav.testimonials', group: 'content', icon: Quote },
  { id: 'errors', label: 'adminApp.nav.errors', group: 'system', icon: AlertTriangle },
  { id: 'settings', label: 'adminApp.nav.settings', group: 'system', icon: Settings },
  { id: 'health', label: 'adminApp.nav.health', group: 'system', icon: HeartPulse },
]

const EMPTY_COUNTS: AdminNavCounts = {
  newRequests: 0,
  unreadNotifications: 0,
  unhandledContact: 0,
  unreadMessages: 0,
  unresolvedErrors: 0,
  failedDeliveries: 0,
}

function badgeFor(id: string, counts: AdminNavCounts): number {
  if (id === 'leads') return counts.newRequests
  if (id === 'contact_messages') return counts.unhandledContact
  if (id === 'messages') return counts.unreadMessages
  if (id === 'errors') return counts.unresolvedErrors
  if (id === 'health') return counts.failedDeliveries
  if (id === 'notifications') return counts.unreadNotifications
  return 0
}

function CountBadge({ value, className }: { value: number; className?: string }) {
  if (value <= 0) return null
  return (
    <span
      className={cn(
        'inline-flex min-w-5 items-center justify-center rounded-full bg-gate-violet px-1.5 py-0.5 text-[10px] font-bold leading-none text-white',
        className,
      )}
    >
      {value > 99 ? '99+' : value}
    </span>
  )
}

interface AdminFrameProps {
  active: string
  counts?: AdminNavCounts
  userEmail?: string | null
  signingOut?: boolean
  signOutError?: boolean
  onSignOut: () => void
  onSelect: (id: string, params?: Record<string, string>) => void
  children: ReactNode
}

export function AdminFrame({
  active,
  counts = EMPTY_COUNTS,
  userEmail,
  signingOut = false,
  signOutError = false,
  onSignOut,
  onSelect,
  children,
}: AdminFrameProps) {
  const { t } = useTranslation()
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('arcorbit-admin-sidebar-collapsed') === 'true'
    } catch {
      return false
    }
  })
  const [moreOpen, setMoreOpen] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const accountRef = useRef<HTMLDivElement>(null)

  const maintenanceQuery = useQuery({
    queryKey: ['site-setting', 'maintenance_mode'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('site_settings')
        .select('value')
        .eq('key', 'maintenance_mode')
        .maybeSingle()
      if (error) throw error
      return data?.value === true
    },
    staleTime: 30_000,
  })
  const maintenanceOn = maintenanceQuery.data === true

  useEffect(() => {
    if (!accountOpen) return
    function handlePointer(event: MouseEvent) {
      if (accountRef.current && !accountRef.current.contains(event.target as Node)) {
        setAccountOpen(false)
      }
    }
    document.addEventListener('mousedown', handlePointer)
    return () => document.removeEventListener('mousedown', handlePointer)
  }, [accountOpen])

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setPaletteOpen((value) => !value)
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [])

  const activeItem = ADMIN_NAV_ITEMS.find((item) => item.id === active)
  const activeLabel = active === 'notifications'
    ? t('adminApp.nav.notifications')
    : activeItem
      ? t(activeItem.label)
      : t('adminApp.nav.overview')

  function toggleCollapsed() {
    setCollapsed((value) => {
      const next = !value
      try {
        localStorage.setItem('arcorbit-admin-sidebar-collapsed', String(next))
      } catch {
        // Persistence is optional.
      }
      return next
    })
  }

  function navigate(id: string, params?: Record<string, string>) {
    setMoreOpen(false)
    setPaletteOpen(false)
    onSelect(id, params)
  }

  function renderNavButton(item: AdminNavItem, options?: { compact?: boolean; inSheet?: boolean }) {
    const Icon = item.icon
    const badge = badgeFor(item.id, counts)
    const isActive = active === item.id
    const label = t(item.label)
    if (collapsed && !options?.inSheet) {
      return (
        <button
          key={item.id}
          type="button"
          title={label}
          aria-label={label}
          aria-current={isActive ? 'page' : undefined}
          onClick={() => navigate(item.id)}
          className={cn(
            'relative flex size-11 items-center justify-center rounded-button text-muted-foreground transition-colors hover:bg-card-strong hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            isActive && 'bg-card-strong text-foreground',
          )}
        >
          {isActive ? (
            <span aria-hidden="true" className="absolute inset-y-2 start-0 w-0.5 rounded-full bg-primary" />
          ) : null}
          <Icon aria-hidden="true" className="size-5" />
          {badge > 0 ? (
            <span aria-hidden="true" className="absolute end-1 top-1 size-2 rounded-full bg-gate-violet" />
          ) : null}
        </button>
      )
    }
    return (
      <button
        key={item.id}
        type="button"
        aria-current={isActive ? 'page' : undefined}
        onClick={() => navigate(item.id)}
        className={cn(
          'relative flex min-h-11 w-full items-center gap-3 rounded-button px-3 text-start text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          isActive
            ? 'bg-card-strong text-foreground'
            : 'text-muted-foreground hover:bg-card-strong hover:text-foreground',
          options?.compact && 'min-h-12',
        )}
      >
        {isActive ? (
          <span aria-hidden="true" className="absolute inset-y-2 start-0 w-0.5 rounded-full bg-primary" />
        ) : null}
        <Icon aria-hidden="true" className="size-4 shrink-0" />
        <span className="min-w-0 flex-1 truncate">{label}</span>
        <CountBadge value={badge} />
      </button>
    )
  }

  const mobileTabs: Array<{ id: string; label: string; icon: LucideIcon; badge?: number }> = [
    { id: 'overview', label: t('adminApp.nav.overview'), icon: LayoutDashboard },
    { id: 'leads', label: t('adminApp.nav.leads'), icon: Inbox, badge: counts.newRequests },
    { id: 'messages', label: t('adminApp.nav.messages'), icon: MessageSquare, badge: counts.unreadMessages },
    { id: 'notifications', label: t('adminApp.nav.notifications'), icon: Bell, badge: counts.unreadNotifications },
  ]

  return (
    <div className="min-h-screen bg-background text-foreground">
      <aside
        aria-label={t('adminApp.mobileNav')}
        className={cn(
          'fixed inset-y-0 start-0 z-40 hidden flex-col border-e border-line bg-card transition-[width] duration-200 lg:flex',
          collapsed ? 'w-20' : 'w-72',
        )}
      >
        <div className={cn('flex min-h-16 items-center gap-2 border-b border-line px-4', collapsed && 'justify-center px-2')}>
          <Link
            to="/admin"
            onClick={(event) => {
              event.preventDefault()
              navigate('overview')
            }}
            className="flex min-w-0 items-center gap-2 rounded-button font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label={t('admin.title')}
          >
            <Logo className="size-8 shrink-0" />
            {!collapsed ? (
              <span className="truncate">
                <span className="block text-sm leading-tight">Arcorbit</span>
                <span className="block text-[11px] font-normal leading-tight text-muted-foreground">{t('admin.title')}</span>
              </span>
            ) : null}
          </Link>
        </div>
        <nav aria-label={t('adminApp.mobileNav')} className="min-h-0 flex-1 overflow-y-auto px-3 py-4">
          {ADMIN_NAV_GROUPS.map((group) => (
            <div key={group} className="mb-5 last:mb-0">
              {!collapsed ? (
                <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {t(`adminApp.navGroups.${group}`)}
                </p>
              ) : null}
              <div className={cn('space-y-1', collapsed && 'flex flex-col items-center')}>
                {ADMIN_NAV_ITEMS.filter((item) => item.group === group).map((item) => renderNavButton(item))}
              </div>
            </div>
          ))}
        </nav>
        <div className="border-t border-line p-3">
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-label={t(collapsed ? 'adminApp.expand' : 'adminApp.collapse')}
            title={t(collapsed ? 'adminApp.expand' : 'adminApp.collapse')}
            className={cn(
              'flex min-h-11 w-full items-center gap-2 rounded-button px-3 text-sm text-muted-foreground hover:bg-card-strong hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              collapsed && 'justify-center px-0',
            )}
          >
            {collapsed ? (
              <PanelLeftOpen aria-hidden="true" className="size-5" />
            ) : (
              <>
                <PanelLeftClose aria-hidden="true" className="size-4" />
                <span>{t('adminApp.collapse')}</span>
              </>
            )}
          </button>
        </div>
      </aside>

      <div className={cn('min-w-0 transition-[padding] duration-200', collapsed ? 'lg:ps-20' : 'lg:ps-72')}>
        <header className="sticky top-0 z-30 border-b border-line bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/85">
          <div className="mx-auto flex min-h-16 max-w-[1400px] items-center gap-2 px-4 sm:px-6">
            <Link
              to="/admin"
              onClick={(event) => {
                event.preventDefault()
                navigate('overview')
              }}
              className="flex items-center gap-2 rounded-button focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:hidden"
              aria-label={t('admin.title')}
            >
              <Logo className="size-7" />
            </Link>
            <h1 className="hidden min-w-0 truncate text-base font-semibold lg:block">{activeLabel}</h1>

            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="ms-auto flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-button border border-line bg-card px-3 text-sm text-muted-foreground hover:border-line-strong hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:max-w-md lg:ms-6"
              aria-label={t('adminApp.search')}
            >
              <Search aria-hidden="true" className="size-4 shrink-0" />
              <span className="truncate">{t('adminApp.search')}</span>
              <kbd className="ms-auto hidden shrink-0 rounded border border-line bg-background px-1.5 py-0.5 text-[10px] font-medium sm:inline">
                Ctrl K
              </kbd>
            </button>

            <div className="ms-auto flex shrink-0 items-center gap-1 sm:gap-1.5">
              <NotificationBell admin onOpenAll={() => navigate('notifications')} />
              <LanguageToggle className="hidden sm:inline-flex" />
              <ThemeToggle className="hidden sm:inline-flex" />
              <div ref={accountRef} className="relative">
                <button
                  type="button"
                  onClick={() => setAccountOpen((value) => !value)}
                  aria-expanded={accountOpen}
                  aria-controls="admin-account-menu"
                  aria-label={t('adminApp.account')}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-button border border-line bg-card px-2 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <User aria-hidden="true" className="size-4" />
                  <ChevronDown aria-hidden="true" className="hidden size-3.5 sm:block" />
                </button>
                {accountOpen ? (
                  <div
                    id="admin-account-menu"
                    className="absolute end-0 top-full z-50 mt-2 w-64 rounded-card border border-line bg-card p-2 shadow-xl"
                  >
                    <div className="border-b border-line px-2 pb-2">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t('adminApp.account')}</p>
                      <p dir="ltr" className="selectable mt-1 truncate text-sm text-foreground">{userEmail ?? '—'}</p>
                    </div>
                    <div className="mt-1 space-y-0.5">
                      <Link
                        to="/portal"
                        onClick={() => setAccountOpen(false)}
                        className="flex min-h-11 items-center gap-2 rounded-button px-2 text-sm text-muted-foreground hover:bg-card-strong hover:text-foreground"
                      >
                        <ExternalLink aria-hidden="true" className="size-4" />
                        {t('adminApp.openPortal')}
                      </Link>
                      <div className="flex items-center justify-between gap-2 px-1 sm:hidden">
                        <LanguageToggle showLabel />
                        <ThemeToggle />
                      </div>
                      <button
                        type="button"
                        disabled={signingOut}
                        onClick={() => {
                          setAccountOpen(false)
                          onSignOut()
                        }}
                        className="flex min-h-11 w-full items-center gap-2 rounded-button px-2 text-sm text-muted-foreground hover:bg-card-strong hover:text-foreground disabled:opacity-60"
                      >
                        <LogOut aria-hidden="true" className="size-4" />
                        {signingOut ? t('adminApp.signingOut') : t('adminApp.signOut')}
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </header>

        {signOutError ? (
          <div role="alert" className="border-b border-line bg-card px-4 py-2 text-sm text-glow sm:px-6">
            {t('admin.actionError')}
          </div>
        ) : null}

        {maintenanceOn ? (
          <div role="status" className="border-b border-amber-500/40 bg-amber-500/10">
            <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-2 px-4 py-2 text-sm text-amber-800 dark:text-amber-200 sm:px-6">
              <span className="flex items-center gap-2">
                <AlertTriangle aria-hidden="true" className="size-4 shrink-0" />
                {t('adminApp.maintenanceBanner')}
              </span>
              <button
                type="button"
                onClick={() => navigate('settings', { tab: 'maintenance' })}
                className="rounded-button px-2 py-1 text-xs font-semibold underline underline-offset-2 hover:bg-amber-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {t('adminApp.maintenanceBannerAction')}
              </button>
            </div>
          </div>
        ) : null}

        <main className="mx-auto w-full max-w-[1400px] px-4 pb-28 pt-5 sm:px-6 sm:pt-6 lg:pb-10 lg:pt-8">
          {children}
        </main>
      </div>

      <nav
        aria-label={t('adminApp.mobileNav')}
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-card/95 backdrop-blur pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <div className="mx-auto grid max-w-xl grid-cols-5">
          {mobileTabs.map((tab) => {
            const Icon = tab.icon
            const isActive = active === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => navigate(tab.id)}
                className={cn(
                  'relative flex min-h-16 flex-col items-center justify-center gap-1 px-1 text-[10px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
                  isActive ? 'text-foreground' : 'text-muted-foreground',
                )}
              >
                {isActive ? (
                  <span aria-hidden="true" className="absolute inset-x-4 top-0 h-0.5 rounded-full bg-primary" />
                ) : null}
                <span className="relative">
                  <Icon aria-hidden="true" className="size-5" />
                  {tab.badge && tab.badge > 0 ? (
                    <span aria-hidden="true" className="absolute -end-2 -top-1.5 inline-flex min-w-4 items-center justify-center rounded-full bg-gate-violet px-1 text-[9px] font-bold leading-4 text-white">
                      {tab.badge > 99 ? '99+' : tab.badge}
                    </span>
                  ) : null}
                </span>
                <span className="max-w-full truncate">{tab.label}</span>
              </button>
            )
          })}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            aria-haspopup="dialog"
            className={cn(
              'flex min-h-16 flex-col items-center justify-center gap-1 px-1 text-[10px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
              moreOpen ? 'text-foreground' : 'text-muted-foreground',
            )}
          >
            <MoreHorizontal aria-hidden="true" className="size-5" />
            <span>{t('adminApp.more')}</span>
          </button>
        </div>
      </nav>

      <AdminModal
        open={moreOpen}
        onClose={() => setMoreOpen(false)}
        title={t('adminApp.more')}
        placement="bottom"
        size="md"
      >
        <nav aria-label={t('adminApp.mobileNav')} className="space-y-4">
          <div>
            <p className="mb-1 px-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {t('adminApp.navGroups.overview')}
            </p>
            <div className="space-y-1">
              {renderNavButton(
                { id: 'notifications', label: 'adminApp.nav.notifications', group: 'overview', icon: Bell },
                { compact: true, inSheet: true },
              )}
            </div>
          </div>
          {ADMIN_NAV_GROUPS.map((group) => (
            <div key={group}>
              <p className="mb-1 px-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {t(`adminApp.navGroups.${group}`)}
              </p>
              <div className="space-y-1">
                {ADMIN_NAV_ITEMS.filter((item) => item.group === group).map((item) =>
                  renderNavButton(item, { compact: true, inSheet: true }),
                )}
              </div>
            </div>
          ))}
        </nav>
      </AdminModal>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onNavigate={navigate}
      />
    </div>
  )
}

function CommandPalette({
  open,
  onClose,
  onNavigate,
}: {
  open: boolean
  onClose: () => void
  onNavigate: (id: string, params?: Record<string, string>) => void
}) {
  const { t, i18n } = useTranslation()
  const [term, setTerm] = useState('')
  const [debounced, setDebounced] = useState('')

  useEffect(() => {
    if (!open) {
      setTerm('')
      setDebounced('')
    }
  }, [open])

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(term.trim()), 200)
    return () => window.clearTimeout(timer)
  }, [term])

  const searchQuery = useQuery({
    queryKey: ['admin-search', debounced],
    queryFn: () => fetchAdminSearch(debounced),
    enabled: open && debounced.length >= 2,
    staleTime: 10_000,
  })

  const flatResults = useMemo(() => {
    const data = searchQuery.data
    if (!data) return []
    const locale = i18n.resolvedLanguage === 'ar' ? 'ar' : 'en'
    const items: Array<{ key: string; label: string; hint: string; id: string; params: Record<string, string> }> = []
    for (const request of data.requests) {
      items.push({
        key: `req-${request.id}`,
        label: request.name,
        hint: `${t('adminApp.searchRequests')} · ${request.service || request.email || t('adminApp.leads.unknownService')}`,
        id: 'leads',
        params: { focus: request.id },
      })
    }
    for (const client of data.clients) {
      items.push({
        key: `client-${client.id}`,
        label: client.full_name || client.email || t('adminApp.clients.unassigned'),
        hint: `${t('adminApp.searchClients')}${client.email ? ` · ${client.email}` : ''}`,
        id: 'clients',
        params: { focus: client.id },
      })
    }
    for (const project of data.projects) {
      items.push({
        key: `project-${project.id}`,
        label: project.title,
        hint: `${t('adminApp.searchProjects')} · ${t(`adminApp.projectStatuses.${project.status}`)}`,
        id: 'projects',
        params: { focus: project.id },
      })
    }
    for (const post of data.posts) {
      items.push({
        key: `post-${post.id}`,
        label: locale === 'ar' && post.title_ar ? post.title_ar : post.title_en,
        hint: `${t('adminApp.searchPosts')} · ${post.slug}`,
        id: 'blog_posts',
        params: { focus: post.id },
      })
    }
    return items
  }, [i18n.resolvedLanguage, searchQuery.data, t])

  function choose(item: { id: string; params: Record<string, string> }) {
    onNavigate(item.id, item.params)
    onClose()
  }

  return (
    <AdminModal
      open={open}
      onClose={onClose}
      title={t('adminApp.search')}
      description={t('adminApp.searchHint')}
      size="lg"
    >
      <div>
        <label className="block">
          <span className="sr-only">{t('adminApp.searchPlaceholder')}</span>
          <span className="relative block">
            <Search aria-hidden="true" className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              data-autofocus
              type="search"
              value={term}
              onChange={(event) => setTerm(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && flatResults[0]) {
                  event.preventDefault()
                  choose(flatResults[0])
                }
              }}
              placeholder={t('adminApp.searchPlaceholder')}
              className="block min-h-12 w-full rounded-button border border-line bg-background pe-3 ps-9 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </span>
        </label>
        <div className="mt-3 min-h-24">
          {debounced.length < 2 ? (
            <p className="px-1 py-4 text-sm text-muted-foreground">{t('adminApp.searchPlaceholder')}</p>
          ) : searchQuery.isPending ? (
            <div className="space-y-2" role="status" aria-live="polite">
              <span className="sr-only">{t('adminApp.loading')}</span>
              <AdminSkeleton className="h-12" />
              <AdminSkeleton className="h-12" />
              <AdminSkeleton className="h-12" />
            </div>
          ) : searchQuery.isError ? (
            <p role="alert" className="px-1 py-4 text-sm text-glow">{t('adminApp.errorTitle')}</p>
          ) : flatResults.length === 0 ? (
            <p className="px-1 py-4 text-sm text-muted-foreground">{t('adminApp.noResults')}</p>
          ) : (
            <ul className="space-y-1">
              {flatResults.map((item) => (
                <li key={item.key}>
                  <button
                    type="button"
                    onClick={() => choose(item)}
                    className="flex min-h-12 w-full items-center justify-between gap-3 rounded-button px-3 py-2 text-start hover:bg-card-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">{item.label}</span>
                      <span className="block truncate text-xs text-muted-foreground">{item.hint}</span>
                    </span>
                    <span className="shrink-0 text-xs text-accent-text">{t('adminApp.open')}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </AdminModal>
  )
}
