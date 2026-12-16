import { PortalFrame } from '@/components/portal/portal-frame'
import { StartPage } from '@/pages/start'

export function PortalNewRequestPage() {
  return (
    <PortalFrame>
      <StartPage portalMode />
    </PortalFrame>
  )
}
