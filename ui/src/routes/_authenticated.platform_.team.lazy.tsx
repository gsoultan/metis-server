import { createLazyFileRoute } from '@tanstack/react-router'
import { PlatformTeam } from '../pages/PlatformTeam'

export const Route = createLazyFileRoute('/_authenticated/platform_/team')({
  component: PlatformTeam,
})
