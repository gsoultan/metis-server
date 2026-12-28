import { notifications } from '@mantine/notifications';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { PersonField } from '../domain/personFields';
import { processService } from '../services/api';
import { errorMessage } from '../services/shared/errors';
import { useAppStore } from '../store/useAppStore';

/**
 * Whose fields a list or a change acts on: the current project's
 * organization, read through the project, or the current organization
 * directly. Either way they are the organization's fields, which every
 * project shares.
 */
export type PersonFieldsScope = 'project' | 'organization';

/** The current project or organization, and the query key its fields are kept under. */
const useFieldsOwner = (scope: PersonFieldsScope) => {
  const currentProjectId = useAppStore((state) => state.currentProjectId);
  const currentOrganizationId = useAppStore((state) => state.currentOrganizationId);
  const id = scope === 'organization' ? currentOrganizationId : currentProjectId;
  return { id, key: ['personFields', scope, id] as const };
};

/** The facts the organization keeps about its people: department, grade, unit. */
export const usePersonFields = (scope: PersonFieldsScope = 'project') => {
  const token = useAppStore((state) => state.token);
  const owner = useFieldsOwner(scope);
  return useQuery({
    queryKey: owner.key,
    queryFn: ({ signal }) => {
      if (!owner.id || !token) return Promise.resolve([]);
      return scope === 'organization'
        ? processService.listOrganizationPersonFields(owner.id, signal)
        : processService.listPersonFields(owner.id, signal);
    },
    enabled: !!owner.id && !!token,
  });
};

export const useSavePersonField = (scope: PersonFieldsScope = 'project') => {
  const queryClient = useQueryClient();
  const owner = useFieldsOwner(scope);
  return useMutation<PersonField | undefined, Error, PersonField>({
    mutationFn: async (field) => {
      if (!owner.id) throw new Error(scope === 'organization' ? 'No organization selected' : 'No project selected');
      return scope === 'organization'
        ? processService.saveOrganizationPersonField(owner.id, field)
        : processService.savePersonField(owner.id, field);
    },
    onSuccess: () => {
      // Every project of the organization shares the fields.
      queryClient.invalidateQueries({ queryKey: ['personFields'] });
    },
    onError: (error: unknown) => {
      notifications.show({
        title: 'The field was not saved',
        message: errorMessage(error, 'It is as it was.'),
        color: 'red',
      });
    },
  });
};

export const useDeletePersonField = (scope: PersonFieldsScope = 'project') => {
  const queryClient = useQueryClient();
  const owner = useFieldsOwner(scope);
  return useMutation<void, Error, string>({
    mutationFn: async (key) => {
      if (!owner.id) throw new Error(scope === 'organization' ? 'No organization selected' : 'No project selected');
      return scope === 'organization'
        ? processService.deleteOrganizationPersonField(owner.id, key)
        : processService.deletePersonField(owner.id, key);
    },
    onSuccess: () => {
      // People's values for the field went with it, in every project.
      queryClient.invalidateQueries({ queryKey: ['personFields'] });
      queryClient.invalidateQueries({ queryKey: ['participants'] });
      queryClient.invalidateQueries({ queryKey: ['organization-people'] });
    },
    onError: (error: unknown) => {
      notifications.show({
        title: 'The field was not removed',
        message: errorMessage(error, 'It and everybody’s values for it are still there.'),
        color: 'red',
      });
    },
  });
};

export const useSetParticipantFields = () => {
  const queryClient = useQueryClient();
  const currentProjectId = useAppStore((state) => state.currentProjectId);
  return useMutation<Record<string, string>, Error, { id: string; fields: Record<string, string> }>({
    mutationFn: async ({ id, fields }) => {
      if (!currentProjectId) throw new Error('No project selected');
      return processService.setParticipantFields(currentProjectId, id, fields);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['participants', currentProjectId] });
    },
    onError: (error: unknown) => {
      notifications.show({
        title: 'Their details were not changed',
        message: errorMessage(error, 'They are as they were.'),
        color: 'red',
      });
    },
  });
};
