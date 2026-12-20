import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { ContentState } from '@/components/content/content-state'
import { Button } from '@/components/ui/button'
import { supabase } from '@/lib/supabase/client'

type ErrorLog = {
  id: string
  ref_code: string
  route: string
  message: string
  created_at: string
  resolved: boolean
}

export function ErrorsManager() {
  const { i18n, t } = useTranslation()
  const queryClient = useQueryClient()
  const errorsQuery = useQuery({
    queryKey: ['admin-error-logs'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('error_logs')
        .select('id, ref_code, route, message, created_at, resolved')
        .order('created_at', { ascending: false })
        .limit(1000)
      if (error) throw error
      return data as ErrorLog[]
    },
  })
  const resolveMutation = useMutation({
    mutationFn: async ({ refCode, resolved }: { refCode: string; resolved: boolean }) => {
      const { error } = await supabase
        .from('error_logs')
        .update({ resolved })
        .eq('ref_code', refCode)
      if (error) throw error
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin-error-logs'] })
      toast.success(t('admin.saved'))
    },
    onError: () => toast.error(t('admin.actionError')),
  })
  const groupedErrors = new Map<string, ErrorLog & { count: number }>()

  for (const error of errorsQuery.data ?? []) {
    const existing = groupedErrors.get(error.ref_code)
    if (existing) {
      existing.count += 1
      existing.resolved = existing.resolved && error.resolved
      if (error.created_at > existing.created_at) existing.created_at = error.created_at
    } else {
      groupedErrors.set(error.ref_code, { ...error, count: 1 })
    }
  }

  return (
    <section>
      <h1 className="text-2xl font-semibold">{t('admin.errors')}</h1>
      <div className="mt-5">
        <ContentState
          loading={errorsQuery.isPending}
          error={errorsQuery.isError}
          empty={false}
        />
      </div>
      {!errorsQuery.isPending && !errorsQuery.isError && groupedErrors.size === 0 ? (
        <p className="rounded-card border border-line bg-card p-5 text-sm text-muted-foreground">
          {t('admin.noErrors')}
        </p>
      ) : null}
      {resolveMutation.isError ? (
        <p role="alert" className="mt-4 text-sm text-glow">
          {t('admin.actionError')}
        </p>
      ) : null}
      <ul className="mt-4 space-y-3">
        {[...groupedErrors.values()].map((item) => (
          <li
            key={item.ref_code}
            className="rounded-card border border-line bg-card p-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-mono text-sm font-semibold selectable">{item.ref_code}</p>
                <p className="mt-1 break-all text-xs text-muted-foreground">
                  {item.route}
                </p>
                <p className="mt-2 text-sm">{item.message}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {t('admin.errorCount', { count: item.count })} ·{' '}
                  {t('admin.lastSeen')}: {new Date(item.created_at).toLocaleString(
                    i18n.resolvedLanguage === 'ar' ? 'ar' : 'en',
                  )}
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant={item.resolved ? 'secondary' : 'primary'}
                disabled={resolveMutation.isPending}
                onClick={() =>
                  resolveMutation.mutate({
                    refCode: item.ref_code,
                    resolved: !item.resolved,
                  })
                }
              >
                {t(item.resolved ? 'admin.reopenError' : 'admin.resolveError')}
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
