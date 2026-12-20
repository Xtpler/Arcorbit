import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { ContentState } from '@/components/content/content-state'
import { Button } from '@/components/ui/button'
import { fetchAdminClients, updateAdminClientName } from '@/lib/supabase/admin'

export function ClientsManager() {
  const { t, i18n } = useTranslation()
  const queryClient = useQueryClient()
  const [actionError, setActionError] = useState('')
  const clientsQuery = useQuery({
    queryKey: ['admin-clients'],
    queryFn: fetchAdminClients,
  })
  const updateMutation = useMutation({
    mutationFn: (values: { id: string; name: string }) =>
      updateAdminClientName(values.id, values.name),
    onSuccess: async () => {
      setActionError('')
      await queryClient.invalidateQueries({ queryKey: ['admin-clients'] })
      toast.success(t('admin.saved'))
    },
    onError: () => {
      setActionError(t('admin.actionError'))
      toast.error(t('admin.actionError'))
    },
  })
  const dateFormatter = new Intl.DateTimeFormat(i18n.resolvedLanguage, {
    dateStyle: 'medium',
  })

  function saveName(event: FormEvent<HTMLFormElement>, id: string) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    updateMutation.mutate({
      id,
      name: String(formData.get('full_name') ?? '').trim(),
    })
  }

  return (
    <section>
      <h1 className="text-2xl font-semibold">{t('admin.clients')}</h1>
      <div className="mt-4">
        <ContentState
          loading={clientsQuery.isPending}
          error={clientsQuery.isError}
          empty={false}
        />
        {clientsQuery.data?.length === 0 && !clientsQuery.isPending && !clientsQuery.isError ? (
          <p className="rounded-card border border-line bg-card p-5 text-sm text-muted-foreground">
            {t('admin.empty')}
          </p>
        ) : null}
        <ul className="space-y-3">
          {clientsQuery.data?.map((client) => (
            <li
              key={client.id}
              className="flex flex-col gap-3 rounded-card border border-line bg-card p-4 sm:flex-row sm:items-center"
            >
              <div className="min-w-0 flex-1">
                <p dir="ltr" className="break-all text-sm font-medium">
                  {client.email ?? client.id}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {t('admin.createdAt')}: {dateFormatter.format(new Date(client.created_at))}
                </p>
              </div>
              <form className="flex w-full gap-2 sm:max-w-md" onSubmit={(event) => saveName(event, client.id)}>
                <label className="sr-only" htmlFor={`client-name-${client.id}`}>
                  {t('admin.fullName')}
                </label>
                <input
                  id={`client-name-${client.id}`}
                  name="full_name"
                  defaultValue={client.full_name ?? ''}
                  maxLength={120}
                  required
                  className="h-10 min-w-0 flex-1 rounded-button border border-line bg-background px-3 text-sm"
                />
                <Button type="submit" size="sm" variant="secondary" disabled={updateMutation.isPending}>
                  {t('admin.save')}
                </Button>
              </form>
            </li>
          ))}
        </ul>
      </div>
      {actionError ? <p role="alert" className="mt-4 text-sm text-glow">{actionError}</p> : null}
    </section>
  )
}
