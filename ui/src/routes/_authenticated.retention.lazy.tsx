import { createLazyFileRoute } from '@tanstack/react-router'
import { DataRetention } from '../pages/DataRetention'
import { useAppStore } from '../store/useAppStore'
import { useEffect } from 'react'

export const Route = createLazyFileRoute('/_authenticated/retention')({
  component: DataRetentionRoute,
})

function DataRetentionRoute() {
  const { setActiveTab } = useAppStore()
  useEffect(() => {
    setActiveTab('retention')
  }, [setActiveTab])

  return <DataRetention />
}
