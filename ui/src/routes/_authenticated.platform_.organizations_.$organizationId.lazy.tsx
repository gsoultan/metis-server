import { createLazyFileRoute } from '@tanstack/react-router'
import { PlatformOrganization } from '../pages/PlatformOrganization'

export const Route = createLazyFileRoute('/_authenticated/platform_/organizations_/$organizationId')({
  component: PlatformOrganizationRoute,
})

function PlatformOrganizationRoute() {
  const { organizationId } = Route.useParams()
  return <PlatformOrganization organizationId={organizationId} />
}
