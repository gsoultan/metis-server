import { notifications } from '@mantine/notifications';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { GroupChange, GroupRole, NewGroup } from '../domain/organizationPeople';
import { organizationPeopleService, type OrganizationPeopleQuery } from '../services/domains/organizationPeopleService';
import { unitShareService } from '../services/domains/unitShareService';
import { errorMessage } from '../services/shared/errors';
import { useAppStore } from '../store/useAppStore';

/**
 * Everything here is keyed beneath the organization, so a change to a group, a
 * membership or a share refreshes the people, the groups and the shares at once:
 * each is drawn from the others.
 */
const organizationKey = (organizationId: string | null) => ['organization-people', organizationId];

function useOrganization() {
  const organizationId = useAppStore((state) => state.currentOrganizationId);
  const token = useAppStore((state) => state.token);
  return { organizationId, enabled: !!organizationId && !!token };
}

/** One page of the organization's people. */
export const useOrganizationPeople = (query: OrganizationPeopleQuery) => {
  const { organizationId, enabled } = useOrganization();
  return useQuery({
    queryKey: [...organizationKey(organizationId), 'people', query],
    queryFn: ({ signal }) => organizationPeopleService.listOrganizationPeople(organizationId!, query, signal),
    enabled,
    placeholderData: (previous) => previous,
  });
};

/** Every group of the organization. */
export const useOrganizationGroups = () => {
  const { organizationId, enabled } = useOrganization();
  return useQuery({
    queryKey: [...organizationKey(organizationId), 'groups'],
    queryFn: ({ signal }) => organizationPeopleService.listOrganizationGroups(organizationId!, signal),
    enabled,
  });
};

/** The people in one group, with their part in it. */
export const useOrganizationGroupMembers = (groupId: string | null) => {
  const { organizationId, enabled } = useOrganization();
  return useQuery({
    queryKey: [...organizationKey(organizationId), 'groups', groupId, 'members'],
    queryFn: ({ signal }) => organizationPeopleService.listOrganizationGroupMembers(organizationId!, groupId!, signal),
    enabled: enabled && !!groupId,
  });
};

/** The people this organization shares, and the people others share with it. */
export const usePersonShares = () => {
  const { organizationId, enabled } = useOrganization();
  return useQuery({
    queryKey: [...organizationKey(organizationId), 'shares'],
    queryFn: ({ signal }) => organizationPeopleService.listPersonShares(organizationId!, signal),
    enabled,
  });
};

/** The units this organization shares, and the units others share with it. */
export const useUnitShares = () => {
  const { organizationId, enabled } = useOrganization();
  return useQuery({
    queryKey: [...organizationKey(organizationId), 'unit-shares'],
    queryFn: ({ signal }) => unitShareService.listUnitShares(organizationId!, signal),
    enabled,
  });
};

function useOrganizationMutation<Input, Output>(
  run: (organizationId: string, input: Input) => Promise<Output>,
  failure: string,
) {
  const queryClient = useQueryClient();
  const organizationId = useAppStore((state) => state.currentOrganizationId);
  return useMutation<Output, Error, Input>({
    mutationFn: (input) => (organizationId ? run(organizationId, input) : Promise.reject(new Error('No organization selected'))),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: organizationKey(organizationId) });
    },
    onError: (error) => {
      notifications.show({ title: failure, message: errorMessage(error, 'Nothing was changed.'), color: 'red' });
    },
  });
}

export const useCreateOrganizationGroup = () =>
  useOrganizationMutation((organizationId, group: NewGroup) => organizationPeopleService.createOrganizationGroup(organizationId, group), 'The group could not be made');

export const useChangeOrganizationGroup = () =>
  useOrganizationMutation(
    (organizationId, { id, change }: { id: string; change: GroupChange }) =>
      organizationPeopleService.changeOrganizationGroup(organizationId, id, change),
    'The group could not be changed',
  );

export const useDeleteOrganizationGroup = () =>
  useOrganizationMutation((organizationId, id: string) => organizationPeopleService.deleteOrganizationGroup(organizationId, id), 'The group could not be deleted');

export const useSetOrganizationGroupMember = () =>
  useOrganizationMutation(
    (organizationId, { groupId, personId, role, main }: { groupId: string; personId: string; role: GroupRole; main: boolean }) =>
      organizationPeopleService.setOrganizationGroupMember(organizationId, groupId, personId, role, main),
    'Their part in the group could not be saved',
  );

export const useRemoveOrganizationGroupMember = () =>
  useOrganizationMutation(
    (organizationId, { groupId, personId }: { groupId: string; personId: string }) =>
      organizationPeopleService.removeOrganizationGroupMember(organizationId, groupId, personId),
    'They could not be taken out of the group',
  );

export const useSharePerson = () =>
  useOrganizationMutation(
    (organizationId, { personId, to }: { personId: string; to: string }) => organizationPeopleService.sharePerson(organizationId, personId, to),
    'The person could not be shared',
  );

export const useAcceptPersonShare = () =>
  useOrganizationMutation((organizationId, shareId: string) => organizationPeopleService.acceptPersonShare(organizationId, shareId), 'The share could not be accepted');

export const useEndPersonShare = () =>
  useOrganizationMutation(
    (organizationId, { shareId, dryRun }: { shareId: string; dryRun: boolean }) =>
      organizationPeopleService.endPersonShare(organizationId, shareId, dryRun),
    'The share could not be ended',
  );

export const useShareUnit = () =>
  useOrganizationMutation(
    (organizationId, { unitId, to }: { unitId: string; to: string }) => unitShareService.shareUnit(organizationId, unitId, to),
    'The unit could not be shared',
  );

export const useAcceptUnitShare = () =>
  useOrganizationMutation((organizationId, shareId: string) => unitShareService.acceptUnitShare(organizationId, shareId), 'The unit could not be accepted');

export const useEndUnitShare = () =>
  useOrganizationMutation(
    (organizationId, { shareId, dryRun }: { shareId: string; dryRun: boolean }) => unitShareService.endUnitShare(organizationId, shareId, dryRun),
    'The unit share could not be ended',
  );
