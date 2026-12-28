import { createFileRoute, redirect } from '@tanstack/react-router'

// Moved into the People section; old links and bookmarks still arrive.
export const Route = createFileRoute('/_authenticated/organization/sharing')({
  beforeLoad: () => {
    throw redirect({ to: '/people/sharing', replace: true })
  },
})
