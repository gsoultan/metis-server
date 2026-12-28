import { createFileRoute, redirect } from '@tanstack/react-router'

// Moved into the People section; old links and bookmarks still arrive.
export const Route = createFileRoute('/_authenticated/organization/fields')({
  beforeLoad: () => {
    throw redirect({ to: '/people/fields', replace: true })
  },
})
