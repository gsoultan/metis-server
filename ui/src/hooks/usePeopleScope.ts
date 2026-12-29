import { notifications } from '@mantine/notifications';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { PeopleScope } from '../domain/peopleScope';
import { peopleScopeService } from '../services/domains/peopleScopeService';
import { errorMessage } from '../services/shared/errors';
import { useAppStore } from '../store/useAppStore';

const scopeKey = (projectId: string | null) => ['people-scope', projectId] as const;

/** Who the current project can give work to. */
export const usePeopleScope = () => {
  const projectId = useAppStore((state) => state.currentProjectId);
  const token = useAppStore((state) => state.token);
  return useQuery({
    queryKey: scopeKey(projectId),
    queryFn: ({ signal }) => peopleScopeService.get(projectId ?? '', signal),
    enabled: !!projectId && !!token,
  });
};

/** What a new scope would do, without making it. */
export const usePreviewPeopleScope = () => {
  const projectId = useAppStore((state) => state.currentProjectId);
  return useMutation({
    mutationFn: (scope: PeopleScope) => peopleScopeService.set(projectId ?? '', scope, false),
  });
};

/** Makes a new scope, and refreshes the project's People with it. */
export const useSetPeopleScope = () => {
  const projectId = useAppStore((state) => state.currentProjectId);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (scope: PeopleScope) => peopleScopeService.set(projectId ?? '', scope, true),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: scopeKey(projectId) });
      queryClient.invalidateQueries({ queryKey: ['participants'] });
    },
    onError: (error: unknown) =>
      notifications.show({ title: 'Who the project gives work to was not changed', message: errorMessage(error, 'Nothing was changed.'), color: 'red' }),
  });
};
