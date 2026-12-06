import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { NewAdministrator } from '../domain/platform';
import { platformService } from '../services/domains/platformService';
import { useAppStore } from '../store/useAppStore';
import { platformStandingKey } from './usePlatformStanding';

export { usePlatformStanding } from './usePlatformStanding';

const overviewKey = ['platform', 'overview'] as const;
const organizationsKey = ['platform', 'organizations'] as const;
const assignmentsKey = ['platform', 'assignments'] as const;
const teamKey = ['platform', 'team'] as const;
const accessKey = (id: string) => ['platform', 'organizations', id, 'assignments'] as const;

/** The Overview, asked again every 15 seconds, as often as each server says it runs. */
export function usePlatformOverview() {
  const token = useAppStore((state) => state.token);
  return useQuery({
    queryKey: overviewKey,
    queryFn: ({ signal }) => platformService.overview(signal),
    enabled: !!token,
    refetchInterval: 15_000,
  });
}

export function usePlatformOrganizations() {
  const token = useAppStore((state) => state.token);
  return useQuery({
    queryKey: organizationsKey,
    queryFn: ({ signal }) => platformService.organizations(signal),
    enabled: !!token,
  });
}

/** Who of the team was let into the organization. */
export function useOrganizationAccess(id: string) {
  const token = useAppStore((state) => state.token);
  return useQuery({
    queryKey: accessKey(id),
    queryFn: ({ signal }) => platformService.organizationAssignments(id, signal),
    enabled: !!token && !!id,
  });
}

/** The signed-in member's assignments, asked again every minute: one ends on its own. */
export function useMyAssignments(enabled = true) {
  const token = useAppStore((state) => state.token);
  return useQuery({
    queryKey: assignmentsKey,
    queryFn: ({ signal }) => platformService.myAssignments(signal),
    enabled: !!token && enabled,
    refetchInterval: 60_000,
  });
}

export function usePlatformTeam() {
  const token = useAppStore((state) => state.token);
  return useQuery({
    queryKey: teamKey,
    queryFn: ({ signal }) => platformService.team(signal),
    enabled: !!token,
  });
}

/** After a change to an organization: the list, the Overview and who can reach it. */
function useOrganizationsChanged() {
  const client = useQueryClient();
  return () => {
    void client.invalidateQueries({ queryKey: organizationsKey });
    void client.invalidateQueries({ queryKey: overviewKey });
  };
}

export function useCreatePlatformOrganization() {
  const changed = useOrganizationsChanged();
  return useMutation({
    mutationFn: (input: { name: string; description?: string; administrator: NewAdministrator }) =>
      platformService.createOrganization(input),
    onSuccess: changed,
  });
}

export function useAddOrganizationAdministrator() {
  const changed = useOrganizationsChanged();
  return useMutation({
    mutationFn: ({ id, administrator }: { id: string; administrator: NewAdministrator }) =>
      platformService.addAdministrator(id, administrator),
    onSuccess: changed,
  });
}

export function useSuspendOrganization() {
  const changed = useOrganizationsChanged();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => platformService.suspend(id, reason),
    onSuccess: changed,
  });
}

export function useReactivateOrganization() {
  const changed = useOrganizationsChanged();
  return useMutation({
    mutationFn: (id: string) => platformService.reactivate(id),
    onSuccess: changed,
  });
}

export function useDeletePlatformOrganization() {
  const changed = useOrganizationsChanged();
  return useMutation({
    mutationFn: ({ id, confirmName }: { id: string; confirmName: string }) =>
      platformService.deleteOrganization(id, confirmName),
    onSuccess: changed,
  });
}

/**
 * An assignment changes what the account may reach, so the organizations it
 * belongs to are read again too: the header's picker lists the one assigned.
 */
function useAssignmentsChanged() {
  const client = useQueryClient();
  return (id: string) => {
    void client.invalidateQueries({ queryKey: assignmentsKey });
    void client.invalidateQueries({ queryKey: accessKey(id) });
    void client.invalidateQueries({ queryKey: ['organizations'] });
  };
}

export function useAssignMyself() {
  const changed = useAssignmentsChanged();
  return useMutation({
    mutationFn: ({ id, ...input }: { id: string; role: string; reason: string; days: number }) =>
      platformService.assignMyself(id, input),
    onSuccess: (_, { id }) => changed(id),
  });
}

export function useEndAssignment() {
  const changed = useAssignmentsChanged();
  return useMutation({
    mutationFn: (id: string) => platformService.endAssignment(id),
    onSuccess: (_, id) => changed(id),
  });
}

/** After a change to the team: the team, and the signed-in account's own standing. */
function useTeamChanged() {
  const client = useQueryClient();
  return () => {
    void client.invalidateQueries({ queryKey: teamKey });
    void client.invalidateQueries({ queryKey: platformStandingKey });
  };
}

export function useAddSuperAdmin() {
  const changed = useTeamChanged();
  return useMutation({ mutationFn: (accountId: string) => platformService.addSuperAdmin(accountId), onSuccess: changed });
}

export function useCreateSuperAdmin() {
  const changed = useTeamChanged();
  return useMutation({
    mutationFn: (input: { username: string; display_name?: string; email?: string; password: string }) =>
      platformService.createSuperAdmin(input),
    onSuccess: changed,
  });
}

export function useRemoveFromTeam() {
  const changed = useTeamChanged();
  return useMutation({ mutationFn: (accountId: string) => platformService.removeFromTeam(accountId), onSuccess: changed });
}

export function useOfferOwnership() {
  const changed = useTeamChanged();
  return useMutation({ mutationFn: (accountId: string) => platformService.offerOwnership(accountId), onSuccess: changed });
}

export function useWithdrawOwnership() {
  const changed = useTeamChanged();
  return useMutation({ mutationFn: () => platformService.withdrawOwnership(), onSuccess: changed });
}

export function useAcceptOwnership() {
  const changed = useTeamChanged();
  return useMutation({ mutationFn: () => platformService.acceptOwnership(), onSuccess: changed });
}
