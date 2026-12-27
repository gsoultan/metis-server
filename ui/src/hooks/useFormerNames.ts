import { notifications } from '@mantine/notifications';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import type { FormerNameOwner } from '../domain/organizationPeople';
import { organizationPeopleService } from '../services/domains/organizationPeopleService';
import { errorMessage } from '../services/shared/errors';
import { useAppStore } from '../store/useAppStore';

/**
 * Lets a unit's or a person's former name go.
 *
 * Units and people are listed on the organization's pages and on a project's
 * People page under keys of their own, so both are refreshed.
 */
export const useForgetFormerName = () => {
  const queryClient = useQueryClient();
  const organizationId = useAppStore((state) => state.currentOrganizationId);
  return useMutation<void, Error, { owner: FormerNameOwner; name: string }>({
    mutationFn: ({ owner, name }) =>
      organizationId
        ? organizationPeopleService.forgetFormerName(organizationId, owner, name)
        : Promise.reject(new Error('No organization selected')),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['organization-people', organizationId] });
      queryClient.invalidateQueries({ queryKey: ['units', organizationId] });
    },
    onError: (error) =>
      notifications.show({ title: 'The former name was not forgotten', message: errorMessage(error, 'It still reaches them.'), color: 'red' }),
  });
};
