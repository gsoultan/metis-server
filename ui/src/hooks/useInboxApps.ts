import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { InboxAppDraft, PersonalKeyPolicy } from '../domain/inboxApps';
import { inboxAppService } from '../services/domains/inboxAppService';
import { useAppStore } from '../store/useAppStore';

const APPS = 'inbox-apps';
const POLICY = 'personal-key-policy';

/** The inbox apps of the organization the app is working in. */
export const useInboxApps = () => {
  const organizationId = useAppStore((state) => state.currentOrganizationId ?? '');
  return useQuery({
    queryKey: [APPS, organizationId],
    queryFn: ({ signal }) => inboxAppService.list(signal),
    enabled: organizationId !== '',
  });
};

/** Makes an app; the answer carries its key, shown once. */
export const useCreateInboxApp = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (draft: InboxAppDraft) => inboxAppService.create(draft),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [APPS] });
    },
  });
};

/** Makes a second key for an app; the answer carries it, shown once. */
export const useRotateInboxApp = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, expiresAt }: { id: string; expiresAt?: string }) => inboxAppService.rotate(id, expiresAt),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [APPS] });
    },
  });
};

/** Revokes an app's key. */
export const useRevokeInboxApp = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => inboxAppService.revoke(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [APPS] });
    },
  });
};

/** The organization's rule for its people's own keys. */
export const usePersonalKeyPolicy = () => {
  const organizationId = useAppStore((state) => state.currentOrganizationId ?? '');
  return useQuery({
    queryKey: [POLICY, organizationId],
    queryFn: ({ signal }) => inboxAppService.personalKeyPolicy(signal),
    enabled: organizationId !== '',
  });
};

/** Changes it. */
export const useSetPersonalKeyPolicy = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (policy: Pick<PersonalKeyPolicy, 'keys_on' | 'max_days'>) => inboxAppService.setPersonalKeyPolicy(policy),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [POLICY] });
    },
  });
};
