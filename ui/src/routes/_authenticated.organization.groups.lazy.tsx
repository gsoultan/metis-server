import { createLazyFileRoute } from '@tanstack/react-router'
import { useEffect } from 'react'

import { OrganizationGroups } from '../pages/OrganizationGroups'
import { useAppStore } from '../store/useAppStore'

export const Route = createLazyFileRoute('/_authenticated/organization/groups')({
  component: OrganizationGroupsRoute,
})

function OrganizationGroupsRoute() {
  const { setActiveTab } = useAppStore()
  useEffect(() => {
    setActiveTab('organization-groups')
  }, [setActiveTab])

  return <OrganizationGroups />
}
