import { createLazyFileRoute } from '@tanstack/react-router'
import { useEffect } from 'react'

import { OrganizationFields } from '../pages/OrganizationFields'
import { useAppStore } from '../store/useAppStore'

export const Route = createLazyFileRoute('/_authenticated/organization/fields')({
  component: OrganizationFieldsRoute,
})

function OrganizationFieldsRoute() {
  const { setActiveTab } = useAppStore()
  useEffect(() => {
    setActiveTab('organization-fields')
  }, [setActiveTab])

  return <OrganizationFields />
}
