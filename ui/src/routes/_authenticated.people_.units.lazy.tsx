import { createLazyFileRoute } from '@tanstack/react-router'
import { useEffect } from 'react'

import { UnitsPage } from '../pages/UnitsPage'
import { useAppStore } from '../store/useAppStore'

export const Route = createLazyFileRoute('/_authenticated/people_/units')({
  component: UnitsRoute,
})

function UnitsRoute() {
  const { setActiveTab } = useAppStore()
  useEffect(() => {
    setActiveTab('people-units')
  }, [setActiveTab])

  return <UnitsPage />
}
