import { notifications } from '@mantine/notifications';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { PersonField } from '../domain/personFields';
import { processService } from '../services/api';
import { errorMessage } from '../services/shared/errors';
import { useAppStore } from '../store/useAppStore';

/** The facts this project keeps about its people: department, grade, unit. */
export const usePersonFields = () => {
  const currentProjectId = useAppStore((state) => state.currentProjectId);
  const token = useAppStore((state) => state.token);
  return useQuery({
    queryKey: ['personFields', currentProjectId],
    queryFn: ({ signal }) =>
      currentProjectId && token ? processService.listPersonFields(currentProjectId, signal) : Promise.resolve([]),
    enabled: !!currentProjectId && !!token,
  });
};

export const useSavePersonField = () => {
  const queryClient = useQueryClient();
  const currentProjectId = useAppStore((state) => state.currentProjectId);
  return useMutation<PersonField | undefined, Error, PersonField>({
    mutationFn: async (field) => {
      if (!currentProjectId) throw new Error('No project selected');
      return processService.savePersonField(currentProjectId, field);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['personFields', currentProjectId] });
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

export const useDeletePersonField = () => {
  const queryClient = useQueryClient();
  const currentProjectId = useAppStore((state) => state.currentProjectId);
  return useMutation<void, Error, string>({
    mutationFn: async (key) => {
      if (!currentProjectId) throw new Error('No project selected');
      return processService.deletePersonField(currentProjectId, key);
    },
    onSuccess: () => {
      // People's values for the field went with it.
      queryClient.invalidateQueries({ queryKey: ['personFields', currentProjectId] });
      queryClient.invalidateQueries({ queryKey: ['participants', currentProjectId] });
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
