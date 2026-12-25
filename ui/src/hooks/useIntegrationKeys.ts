import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { integrationKeyService, type NewIntegrationKey } from '../services/domains/integrationKeyService';
import { useAppStore } from '../store/useAppStore';

const KEYS = 'integration-keys';

/** The keys of the organization the app is working in. */
export const useIntegrationKeys = () => {
  const organizationId = useAppStore((state) => state.currentOrganizationId ?? '');
  return useQuery({
    queryKey: [KEYS, organizationId],
    queryFn: ({ signal }) => integrationKeyService.list(signal),
    enabled: organizationId !== '',
  });
};

/** Makes a key; the answer carries the key itself, shown once. */
export const useCreateIntegrationKey = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (key: NewIntegrationKey) => integrationKeyService.create(key),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [KEYS] });
    },
  });
};

/** Revokes a key. */
export const useRevokeIntegrationKey = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => integrationKeyService.revoke(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [KEYS] });
    },
  });
};
