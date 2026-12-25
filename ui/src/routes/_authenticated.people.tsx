import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'

// Which tab of the People page is open. In the address, so a tab can be
// linked to and survives a reload.
const peopleSearchSchema = z.object({
  tab: z.enum(['people', 'units', 'roles', 'fields']).optional().catch(undefined),
})

export const Route = createFileRoute('/_authenticated/people')({
  validateSearch: (search) => peopleSearchSchema.parse(search),
})
