import { createLazyFileRoute } from '@tanstack/react-router'
import { useEffect } from 'react'

import { OrganizationSharing } from '../pages/OrganizationSharing'
import { useAppStore } from '../store/useAppStore'

export const Route = createLazyFileRoute('/_authenticated/people_/sharing')({
  component: SharingRoute,
})

function SharingRoute() {
  const { setActiveTab } = useAppStore()
  useEffect(() => {
    setActiveTab('people-sharing')
  }, [setActiveTab])

  return <OrganizationSharing />
}
