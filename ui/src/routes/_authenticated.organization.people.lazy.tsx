import { createLazyFileRoute } from '@tanstack/react-router'
import { useEffect } from 'react'

import { OrganizationPeople } from '../pages/OrganizationPeople'
import { useAppStore } from '../store/useAppStore'

export const Route = createLazyFileRoute('/_authenticated/organization/people')({
  component: OrganizationPeopleRoute,
})

function OrganizationPeopleRoute() {
  const { setActiveTab } = useAppStore()
  useEffect(() => {
    setActiveTab('organization-people')
  }, [setActiveTab])

  return <OrganizationPeople />
}
