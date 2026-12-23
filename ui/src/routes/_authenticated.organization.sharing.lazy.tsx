import { createLazyFileRoute } from '@tanstack/react-router'
import { useEffect } from 'react'

import { OrganizationSharing } from '../pages/OrganizationSharing'
import { useAppStore } from '../store/useAppStore'

export const Route = createLazyFileRoute('/_authenticated/organization/sharing')({
  component: OrganizationSharingRoute,
})

function OrganizationSharingRoute() {
  const { setActiveTab } = useAppStore()
  useEffect(() => {
    setActiveTab('organization-sharing')
  }, [setActiveTab])

  return <OrganizationSharing />
}
