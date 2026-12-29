import { createLazyFileRoute } from '@tanstack/react-router'
import { useEffect } from 'react'

import { OrganizationFields } from '../pages/OrganizationFields'
import { useAppStore } from '../store/useAppStore'

export const Route = createLazyFileRoute('/_authenticated/people_/fields')({
  component: FieldsRoute,
})

function FieldsRoute() {
  const { setActiveTab } = useAppStore()
  useEffect(() => {
    setActiveTab('people-fields')
  }, [setActiveTab])

  return <OrganizationFields />
}
