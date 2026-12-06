import { createLazyFileRoute } from '@tanstack/react-router'
import { PlatformOverview } from '../pages/PlatformOverview'

export const Route = createLazyFileRoute('/_authenticated/platform')({
  component: PlatformOverview,
})
