import { createLazyFileRoute } from '@tanstack/react-router'
import { useEffect } from 'react'

import { RolesPage } from '../pages/RolesPage'
import { useAppStore } from '../store/useAppStore'

export const Route = createLazyFileRoute('/_authenticated/people_/roles')({
  component: RolesRoute,
})

function RolesRoute() {
  const { setActiveTab } = useAppStore()
  useEffect(() => {
    setActiveTab('people-roles')
  }, [setActiveTab])

  return <RolesPage />
}
