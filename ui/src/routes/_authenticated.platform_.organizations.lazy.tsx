import { createLazyFileRoute } from '@tanstack/react-router'
import { PlatformOrganizations } from '../pages/PlatformOrganizations'

export const Route = createLazyFileRoute('/_authenticated/platform_/organizations')({
  component: PlatformOrganizations,
})
