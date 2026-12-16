import { useTranslation } from 'react-i18next'

import { ProjectProcessTimeline } from '@/components/process/project-process-timeline'
import { useDocumentTitle } from '@/hooks/use-document-title'

export function ProcessPage() {
  const { t } = useTranslation()
  useDocumentTitle(t('projectProcess.title'))

  return <ProjectProcessTimeline headingLevel="h1" />
}
