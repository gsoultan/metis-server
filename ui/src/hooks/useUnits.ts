import { notifications } from '@mantine/notifications';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { PositionInput } from '../domain/units';
import { errorMessage } from '../services/shared/errors';
import { unitService, type NewUnit, type UnitChange } from '../services/domains/unitService';
import { useAppStore } from '../store/useAppStore';

/**
 * The organization's units, the positions in them and its work roles.
 *
 * Keyed by the organization, beneath a key of their own, so a change to a
 * unit refreshes every list that shows one; the project's People are
 * refreshed too, because each person's row shows their main position.
 */
const unitsKey = (organizationId: string | null) => ['units', organizationId] as const;

function useOrganization() {
  const organizationId = useAppStore((state) => state.currentOrganizationId);
  const token = useAppStore((state) => state.token);
  return { organizationId, enabled: !!organizationId && !!token };
}

/** Refreshes what a change to units, positions or roles can show in. */
function useRefresh() {
  const queryClient = useQueryClient();
  const { organizationId } = useOrganization();
  return () => {
    queryClient.invalidateQueries({ queryKey: unitsKey(organizationId) });
    queryClient.invalidateQueries({ queryKey: ['participants'] });
  };
}

/** A change that failed, said in words a person can act on. */
function failed(title: string, fallback: string) {
  return (error: unknown) => notifications.show({ title, message: errorMessage(error, fallback), color: 'red' });
}

function requireOrganization(organizationId: string | null): string {
  if (!organizationId) throw new Error('No organization selected');
  return organizationId;
}

export const useUnits = () => {
  const { organizationId, enabled } = useOrganization();
  return useQuery({
    queryKey: [...unitsKey(organizationId), 'list'],
    queryFn: ({ signal }) => unitService.listUnits(requireOrganization(organizationId), signal),
    enabled,
  });
};

export const useUnitMembers = (unitId: string | null) => {
  const { organizationId, enabled } = useOrganization();
  return useQuery({
    queryKey: [...unitsKey(organizationId), 'members', unitId],
    queryFn: ({ signal }) => unitService.listMembers(requireOrganization(organizationId), unitId ?? '', signal),
    enabled: enabled && !!unitId,
  });
};

export const useWorkRoles = () => {
  const { organizationId, enabled } = useOrganization();
  return useQuery({
    queryKey: [...unitsKey(organizationId), 'roles'],
    queryFn: ({ signal }) => unitService.listRoles(requireOrganization(organizationId), signal),
    enabled,
  });
};

export const useCreateUnit = () => {
  const { organizationId } = useOrganization();
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (unit: NewUnit) => unitService.createUnit(requireOrganization(organizationId), unit),
    onSuccess: refresh,
    onError: failed('The unit was not made', 'Nothing was changed.'),
  });
};

export const useChangeUnit = () => {
  const { organizationId } = useOrganization();
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ id, change }: { id: string; change: UnitChange }) =>
      unitService.changeUnit(requireOrganization(organizationId), id, change),
    onSuccess: refresh,
    onError: failed('The unit was not changed', 'It is where it was.'),
  });
};

export const useDeleteUnit = () => {
  const { organizationId } = useOrganization();
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (id: string) => unitService.deleteUnit(requireOrganization(organizationId), id),
    onSuccess: refresh,
    onError: failed('The unit was not deleted', 'It is still there, with its people.'),
  });
};

export const useSetPosition = () => {
  const { organizationId } = useOrganization();
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ unitId, personId, position }: { unitId: string; personId: string; position: PositionInput }) =>
      unitService.setPosition(requireOrganization(organizationId), unitId, personId, position),
    onSuccess: refresh,
    onError: failed('The position was not saved', 'It is as it was.'),
  });
};

export const useEndPosition = () => {
  const { organizationId } = useOrganization();
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ unitId, personId }: { unitId: string; personId: string }) =>
      unitService.endPosition(requireOrganization(organizationId), unitId, personId),
    onSuccess: refresh,
    onError: failed('The position was not removed', 'They still hold it.'),
  });
};

export const useCreateRole = () => {
  const { organizationId } = useOrganization();
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ name, description }: { name: string; description: string }) =>
      unitService.createRole(requireOrganization(organizationId), name, description),
    onSuccess: refresh,
    onError: failed('The role was not made', 'Nothing was changed.'),
  });
};

export const useChangeRole = () => {
  const { organizationId } = useOrganization();
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ id, name, description }: { id: string; name?: string; description?: string }) =>
      unitService.changeRole(requireOrganization(organizationId), id, { name, description }),
    onSuccess: refresh,
    onError: failed('The role was not changed', 'It is as it was.'),
  });
};

export const useDeleteRole = () => {
  const { organizationId } = useOrganization();
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (id: string) => unitService.deleteRole(requireOrganization(organizationId), id),
    onSuccess: refresh,
    onError: failed('The role was not deleted', 'Its holders still hold it.'),
  });
};

export const useSetPersonRoles = () => {
  const { organizationId } = useOrganization();
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ personId, roles }: { personId: string; roles: string[] }) =>
      unitService.setPersonRoles(requireOrganization(organizationId), personId, roles),
    onSuccess: refresh,
    onError: failed('The roles were not saved', 'They hold the roles they held.'),
  });
};
