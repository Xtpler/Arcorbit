import { useTranslation } from 'react-i18next'

interface ContentStateProps {
  loading: boolean
  error: boolean
  empty: boolean
}

export function ContentState({ loading, error, empty }: ContentStateProps) {
  const { t } = useTranslation()

  if (loading) {
    return (
      <p role="status" className="rounded-card border border-line bg-card p-5 text-sm text-muted-foreground">
        {t('content.loading')}
      </p>
    )
  }

  if (error) {
    return (
      <p role="alert" className="rounded-card border border-line bg-card p-5 text-sm text-muted-foreground">
        {t('content.error')}
      </p>
    )
  }

  if (empty) {
    return (
      <p className="rounded-card border border-line bg-card p-5 text-sm text-muted-foreground">
        {t('content.empty')}
      </p>
    )
  }

  return null
}
