import { createFileRoute, redirect } from '@tanstack/react-router'
import { z } from 'zod'

// Which people the People page lists: the project's share, or everyone in the
// organization. In the address, so it can be linked to and survives a reload.
// `tab` is the old address of the page's tabs, which are pages of their own now.
const peopleSearchSchema = z.object({
  view: z.enum(['project', 'everyone']).optional().catch(undefined),
  tab: z.enum(['people', 'units', 'roles', 'fields']).optional().catch(undefined),
})

const movedTabs = { units: '/people/units', roles: '/people/roles', fields: '/people/fields' } as const

export const Route = createFileRoute('/_authenticated/people')({
  validateSearch: (search) => peopleSearchSchema.parse(search),
  beforeLoad: ({ search }) => {
    if (search.tab && search.tab !== 'people') {
      throw redirect({ to: movedTabs[search.tab], replace: true })
    }
  },
})
