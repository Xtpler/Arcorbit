import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'

import { ContentState } from '@/components/content/content-state'
import { supabase } from '@/lib/supabase/client'

type ContactMessage = {
  id: string
  name: string
  contact: string
  subject: string
  message: string
  created_at: string
}

export function ContactMessagesManager() {
  const { t, i18n } = useTranslation()
  const query = useQuery({
    queryKey: ['admin-contact-messages'],
    queryFn: async (): Promise<ContactMessage[]> => {
      const { data, error } = await supabase
        .from('contact_messages')
        .select('id,name,contact,subject,message,created_at')
        .order('created_at', { ascending: false })
      if (error) throw error
      return (data ?? []) as ContactMessage[]
    },
  })

  const formatter = new Intl.DateTimeFormat(i18n.resolvedLanguage, {
    dateStyle: 'medium',
    timeStyle: 'short',
  })

  return (
    <section>
      <h1 className="text-2xl font-semibold">{t('admin.contactMessages')}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{t('admin.contactMessagesHint')}</p>

      <ContentState loading={query.isPending} error={query.isError} empty={false} />
      {query.data?.length === 0 && !query.isPending && !query.isError ? (
        <p className="mt-4 rounded-card border border-line bg-card p-5 text-sm text-muted-foreground">
          {t('admin.empty')}
        </p>
      ) : null}

      {query.data?.length ? (
        <ol className="mt-5 space-y-3">
          {query.data.map((item) => (
            <li key={item.id} className="rounded-card border border-line bg-card p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-medium">{item.name}</p>
                  <p dir="auto" className="mt-1 text-sm text-accent-text break-all">
                    {item.contact}
                  </p>
                </div>
                <time className="text-xs text-muted-foreground">
                  {formatter.format(new Date(item.created_at))}
                </time>
              </div>
              <p dir="auto" className="mt-3 text-sm font-medium">
                {item.subject}
              </p>
              <p dir="auto" className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">
                {item.message}
              </p>
            </li>
          ))}
        </ol>
      ) : null}
    </section>
  )
}
