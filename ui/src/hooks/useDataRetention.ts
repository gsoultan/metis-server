import { notifications } from '@mantine/notifications';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { dataRetentionService } from '../services/domains/dataRetentionService';
import { errorMessage } from '../services/shared/errors';
import { useAppStore } from '../store/useAppStore';

/** The organization is in every key: switching organization reads its own periods and months. */
export const dataRetentionKeys = {
  settings: (organizationId: string | null) => ['organization-retention', organizationId] as const,
  history: (organizationId: string | null, kind: string | null) => ['organization-retention', organizationId, 'history', kind] as const,
  archive: (organizationId: string | null) => ['audit-archive', organizationId] as const,
  part: (organizationId: string | null, id: string | null) => ['audit-archive', organizationId, id] as const,
};

/** Every kind's period. Not cached hard: whoever opens them is about to change one. */
export function useRetentionSettings(enabled: boolean) {
  const organizationId = useAppStore((state) => state.currentOrganizationId);
  return useQuery({
    queryKey: dataRetentionKeys.settings(organizationId),
    queryFn: ({ signal }) => dataRetentionService.listSettings(signal),
    enabled,
    retry: false,
  });
}

export function useRetentionHistory(kind: string | null) {
  const organizationId = useAppStore((state) => state.currentOrganizationId);
  return useQuery({
    queryKey: dataRetentionKeys.history(organizationId, kind),
    queryFn: ({ signal }) => dataRetentionService.history(kind ?? '', signal),
    enabled: kind !== null,
  });
}

export function useSetRetentionPeriod(failedTitle: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ kind, days, reason }: { kind: string; days: number | null; reason: string }) =>
      dataRetentionService.setPeriod(kind, days, reason),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['organization-retention'] }),
    onError: (error: unknown) => {
      notifications.show({ title: failedTitle, message: errorMessage(error, ''), color: 'red' });
    },
  });
}

/** The audit log's archived months, newest first. */
export function useAuditArchive(enabled: boolean) {
  const organizationId = useAppStore((state) => state.currentOrganizationId);
  return useQuery({
    queryKey: dataRetentionKeys.archive(organizationId),
    queryFn: ({ signal }) => dataRetentionService.listArchive(signal),
    enabled,
  });
}

/** One archived part, opened. A part never changes once sealed, so it is kept while the page is open. */
export function useAuditArchivePart(id: string | null) {
  const organizationId = useAppStore((state) => state.currentOrganizationId);
  return useQuery({
    queryKey: dataRetentionKeys.part(organizationId, id),
    queryFn: ({ signal }) => dataRetentionService.openArchive(id ?? '', signal),
    enabled: id !== null,
    staleTime: Infinity,
  });
}
