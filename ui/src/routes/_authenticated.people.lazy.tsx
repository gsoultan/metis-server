import { createLazyFileRoute, useNavigate } from '@tanstack/react-router'
import { useEffect } from 'react'

import { ParticipantList } from '../pages/ParticipantList'
import { useAppStore } from '../store/useAppStore'

export const Route = createLazyFileRoute('/_authenticated/people')({
  component: ParticipantListRoute,
})

function ParticipantListRoute() {
  const { setActiveTab } = useAppStore()
  const { view } = Route.useSearch()
  const navigate = useNavigate({ from: '/people' })
  useEffect(() => {
    setActiveTab('people')
  }, [setActiveTab])

  return <ParticipantList view={view} onView={(next) => void navigate({ search: { view: next } })} />
}
