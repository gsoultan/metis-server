import { notifications } from '@mantine/notifications';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { processService } from '../services/api';
import { useAppStore } from '../store/useAppStore';
import type { Away, ImportSummary } from '../domain/participantImport';
import type { ImportCheck } from '../domain/peopleImportCheck';
import { errorMessage } from '../services/shared/errors';
import type { HeldWork, ParticipantsPageQuery, PeopleCleanUp } from '../services/domains/participantService';
import { batches, mergeCleanUps } from '../domain/peopleCleanUp';

type ParticipantsResult = Awaited<ReturnType<typeof processService.listParticipants>>;

/**
 * The people this project's processes can assign work to.
 *
 * `limit` asks for at most that many, under a key of its own beneath the
 * project's, so an import or a removal refreshes it with the whole list.
 */
export const useParticipants = (options: { limit?: number } = {}) => {
  const currentProjectId = useAppStore((state) => state.currentProjectId);
  const token = useAppStore((state) => state.token);
  const { limit } = options;
  return useQuery({
    queryKey: limit ? ['participants', currentProjectId, { limit }] : ['participants', currentProjectId],
    queryFn: ({ signal }) =>
      currentProjectId && token
        ? processService.listParticipants(currentProjectId, signal, { limit })
        : Promise.resolve({ participants: [], err: '' } as ParticipantsResult),
    enabled: !!currentProjectId && !!token,
  });
};

type ParticipantsPageResult = Awaited<ReturnType<typeof processService.listParticipantsPage>>;

/**
 * One page of the People list, searched on the server.
 *
 * Keyed beneath the project's key, so an import, a removal or a password
 * change refreshes the page on screen with the rest of the directory.
 */
export const useParticipantsPage = (query: ParticipantsPageQuery) => {
  const currentProjectId = useAppStore((state) => state.currentProjectId);
  const token = useAppStore((state) => state.token);
  return useQuery({
    queryKey: ['participants', currentProjectId, 'page', query],
    queryFn: ({ signal }) =>
      currentProjectId && token
        ? processService.listParticipantsPage(currentProjectId, query, signal)
        : Promise.resolve({ participants: [], err: '', pageInfo: undefined } as ParticipantsPageResult),
    enabled: !!currentProjectId && !!token,
    // Hold the current rows while the next page loads, so the table does not
    // collapse into a skeleton on every click or keystroke.
    placeholderData: (previous) => previous,
  });
};

/**
 * The People groups of this project: the teams a step's task can be offered
 * to. Refreshed with the directory, since an import is what makes them.
 */
export const useParticipantGroups = () => {
  const currentProjectId = useAppStore((state) => state.currentProjectId);
  const token = useAppStore((state) => state.token);
  return useQuery({
    queryKey: ['participants', currentProjectId, 'groups'],
    queryFn: ({ signal }) =>
      currentProjectId && token
        ? processService.listParticipantGroups(currentProjectId, signal)
        : Promise.resolve({ groups: [], err: '' }),
    enabled: !!currentProjectId && !!token,
  });
};

/**
 * Brings a directory in from a file, an API or a query.
 *
 * The reply is a summary rather than a bare success, because a partial import
 * is the normal case: the good rows land and the rest are reported. Treating it
 * as success-or-failure would throw away the half that says which rows did not.
 */
export const useImportParticipants = () => {
  const queryClient = useQueryClient();
  const currentProjectId = useAppStore((state) => state.currentProjectId);
  return useMutation<ImportSummary, Error, Record<string, unknown>>({
    mutationFn: (source) =>
      currentProjectId
        ? processService.importParticipants(currentProjectId, source)
        : Promise.reject(new Error('No project selected')),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['participants', currentProjectId] });
    },
    onError: (error: unknown) => {
      notifications.show({
        title: 'The directory could not be read',
        message: errorMessage(error, 'Nothing was imported.'),
        color: 'red',
      });
    },
  });
};

/**
 * Reads a directory and reports what importing it would do, writing nothing.
 *
 * A mutation rather than a query: it is asked for when somebody presses Check,
 * and reading an endpoint or a database is not something to repeat on focus.
 * Errors are shown in the dialog, beside the source they are about.
 */
export const useCheckParticipantImport = () => {
  const currentProjectId = useAppStore((state) => state.currentProjectId);
  return useMutation<ImportCheck, Error, Record<string, unknown>>({
    mutationFn: (source) =>
      currentProjectId
        ? processService.checkParticipantImport(currentProjectId, source)
        : Promise.reject(new Error('No project selected')),
  });
};

/**
 * Takes somebody out of a project's directory.
 *
 * Reversible, and the confirmation says so: the row is marked rather than
 * destroyed and keeps its key, so importing a directory that names them again
 * brings back the same person with their group memberships. Their open tasks
 * are untouched either way — a task names its assignee rather than referencing
 * them, so work in an inbox does not disappear because somebody left.
 */
export const useRemoveParticipant = () => {
  const queryClient = useQueryClient();
  const currentProjectId = useAppStore((state) => state.currentProjectId);
  return useMutation<void, Error, string>({
    mutationFn: async (id) => {
      if (!currentProjectId) throw new Error('No project selected');
      await processService.removeParticipant(currentProjectId, id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['participants', currentProjectId] });
    },
    onError: (error: unknown) => {
      notifications.show({
        title: 'They could not be removed',
        message: errorMessage(error, 'The directory is unchanged.'),
        color: 'red',
      });
    },
  });
};

/**
 * Gives a person a password for the People login. It ends every session they
 * had, so the person signs in again with the new one.
 */
export const useSetParticipantPassword = () => {
  const queryClient = useQueryClient();
  const currentProjectId = useAppStore((state) => state.currentProjectId);
  return useMutation<void, Error, { id: string; password: string }>({
    mutationFn: async ({ id, password }) => {
      if (!currentProjectId) throw new Error('No project selected');
      await processService.setParticipantPassword(currentProjectId, id, password);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['participants', currentProjectId] });
      notifications.show({ title: 'Password set', message: 'They can sign in to their tasks with it now.', color: 'teal' });
    },
    onError: (error: unknown) => {
      notifications.show({
        title: 'The password was not set',
        message: errorMessage(error, 'Their sign-in is unchanged.'),
        color: 'red',
      });
    },
  });
};

/**
 * Sets the teams a person is in. Refreshes the directory and its teams, since
 * saving can create a team.
 */
export const useSetParticipantTeams = () => {
  const queryClient = useQueryClient();
  const currentProjectId = useAppStore((state) => state.currentProjectId);
  return useMutation<
    Awaited<ReturnType<typeof processService.setParticipantTeams>>,
    Error,
    { id: string; teams: string[]; work?: HeldWork }
  >({
    mutationFn: async ({ id, teams, work }) => {
      if (!currentProjectId) throw new Error('No project selected');
      return processService.setParticipantTeams(currentProjectId, id, teams, undefined, work);
    },
    onSuccess: (change) => {
      queryClient.invalidateQueries({ queryKey: ['participants', currentProjectId] });
      if (change.teamWork) queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
    onError: (error: unknown) => {
      notifications.show({
        title: 'The teams were not changed',
        message: errorMessage(error, 'They are still in the teams they were in.'),
        color: 'red',
      });
    },
  });
};

/**
 * What the project's People lack before Users stop doing tasks. Read only when
 * asked for: it reads every open task and live model of the project.
 */
export const useDirectoryGaps = (enabled: boolean) => {
  const currentProjectId = useAppStore((state) => state.currentProjectId);
  const token = useAppStore((state) => state.token);
  return useQuery({
    queryKey: ['participants', currentProjectId, 'gaps'],
    queryFn: ({ signal }) =>
      currentProjectId ? processService.listDirectoryGaps(currentProjectId, signal) : Promise.resolve([]),
    enabled: enabled && !!currentProjectId && !!token,
  });
};

/**
 * The project's open tasks nobody can act on. Refused for anybody below an
 * operator, which the caller treats as nothing to show.
 */
export const useStrandedTasks = () => {
  const currentProjectId = useAppStore((state) => state.currentProjectId);
  const token = useAppStore((state) => state.token);
  return useQuery({
    queryKey: ['tasks', 'stranded', currentProjectId],
    queryFn: ({ signal }) =>
      currentProjectId ? processService.listStrandedTasks(currentProjectId, signal) : Promise.resolve([]),
    enabled: !!currentProjectId && !!token,
    retry: false,
    // It reads every open task of the project; a minute old is fresh enough
    // for a list of work that has been stuck for hours.
    staleTime: 60_000,
  });
};

/** Adds gaps the report listed to the project's People. */
export const useFillDirectoryGaps = () => {
  const queryClient = useQueryClient();
  const currentProjectId = useAppStore((state) => state.currentProjectId);
  return useMutation({
    mutationFn: ({ people, groups }: { people: string[]; groups: string[] }) => {
      if (!currentProjectId) throw new Error('No project selected');
      return processService.fillDirectoryGaps(currentProjectId, people, groups);
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['participants', currentProjectId] });
      const skipped = result.skipped?.length ?? 0;
      notifications.show({
        title: 'Added to People',
        message: `${result.people} ${result.people === 1 ? 'person' : 'people'} and ${result.groups} ${result.groups === 1 ? 'group' : 'groups'} added${skipped ? `; ${skipped} skipped` : ''}.`,
        color: 'teal',
      });
    },
    onError: (error: unknown) => {
      notifications.show({
        title: 'Nothing was added',
        message: errorMessage(error, 'The directory is unchanged.'),
        color: 'red',
      });
    },
  });
};

/**
 * The project's people, each with what still needs them. Read only when the
 * clean-up is open: it reads every open task, live model and decision table.
 */
export const useParticipantUses = (enabled: boolean) => {
  const currentProjectId = useAppStore((state) => state.currentProjectId);
  const token = useAppStore((state) => state.token);
  return useQuery({
    queryKey: ['participants', currentProjectId, 'uses'],
    queryFn: ({ signal }) =>
      currentProjectId ? processService.listParticipantUses(currentProjectId, signal) : Promise.resolve([]),
    enabled: enabled && !!currentProjectId && !!token,
    retry: false,
  });
};

/**
 * Takes people nothing needs out of the project's People, a batch at a time.
 * The engine checks each again, so anybody needed since is kept and said why.
 */
export const useCleanUpParticipants = () => {
  const queryClient = useQueryClient();
  const currentProjectId = useAppStore((state) => state.currentProjectId);
  return useMutation<PeopleCleanUp, Error, string[]>({
    mutationFn: async (ids) => {
      if (!currentProjectId) throw new Error('No project selected');
      let result: PeopleCleanUp = { removed: [] };
      for (const batch of batches(ids)) {
        result = mergeCleanUps(result, await processService.cleanUpParticipants(currentProjectId, batch));
      }
      return result;
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['participants', currentProjectId] });
    },
    onError: (error: unknown) => {
      notifications.show({
        title: 'The clean-up stopped',
        message: errorMessage(error, 'People removed before it stopped stay removed; the rest are unchanged.'),
        color: 'red',
      });
    },
  });
};

/** The open tasks one person holds; read when their deactivation is being decided. */
export const useHeldTasks = (participantId: string | null) => {
  const currentProjectId = useAppStore((state) => state.currentProjectId);
  const token = useAppStore((state) => state.token);
  return useQuery({
    queryKey: ['participants', currentProjectId, 'held', participantId],
    queryFn: ({ signal }) =>
      currentProjectId && participantId
        ? processService.listHeldTasks(currentProjectId, participantId, signal)
        : Promise.resolve([]),
    enabled: !!currentProjectId && !!token && !!participantId,
  });
};

/**
 * Deactivates or reactivates somebody. The reply says how many held tasks
 * moved and which stayed, so a refused hand-over is shown rather than lost.
 */
export const useSetParticipantActive = () => {
  const queryClient = useQueryClient();
  const currentProjectId = useAppStore((state) => state.currentProjectId);
  return useMutation({
    mutationFn: ({ id, active, work }: { id: string; active: boolean; work?: HeldWork }) => {
      if (!currentProjectId) throw new Error('No project selected');
      return processService.setParticipantActive(currentProjectId, id, active, work);
    },
    onSuccess: (result, { active }) => {
      queryClient.invalidateQueries({ queryKey: ['participants', currentProjectId] });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      const kept = result.kept?.length ?? 0;
      notifications.show({
        title: active ? 'Activated' : 'Deactivated',
        message: active
          ? 'They receive new work again. Nothing was moved back to them.'
          : `${result.moved} ${result.moved === 1 ? 'task' : 'tasks'} moved${kept ? `; ${kept} still with them, listed under Nobody can act` : ''}.`,
        color: kept ? 'yellow' : 'teal',
      });
    },
    onError: (error: unknown) => {
      notifications.show({
        title: 'Nothing changed',
        message: errorMessage(error, 'They are as they were.'),
        color: 'red',
      });
    },
  });
};

/** Marks somebody away until a time, or back with away null. */
export const useSetParticipantAway = () => {
  const queryClient = useQueryClient();
  const currentProjectId = useAppStore((state) => state.currentProjectId);
  return useMutation({
    mutationFn: ({ id, away }: { id: string; away: Away | null }) => {
      if (!currentProjectId) throw new Error('No project selected');
      return processService.setParticipantAway(currentProjectId, id, away);
    },
    onSuccess: (_, { away }) => {
      queryClient.invalidateQueries({ queryKey: ['participants', currentProjectId] });
      notifications.show({
        title: away ? 'Marked away' : 'Marked back',
        message: away
          ? 'Steps that skip people who are away pass them by until then. Their tasks stay with them.'
          : 'Steps offer them work again.',
        color: 'teal',
      });
    },
    onError: (error: unknown) => {
      notifications.show({
        title: 'Nothing changed',
        message: errorMessage(error, 'Their leave is as it was.'),
        color: 'red',
      });
    },
  });
};

/** The people above somebody, read through a person field (reports_to unless named). */
export const useManagers = (participantId: string | null, field?: string) => {
  const currentProjectId = useAppStore((state) => state.currentProjectId);
  const token = useAppStore((state) => state.token);
  return useQuery({
    queryKey: ['participants', currentProjectId, 'managers', participantId, field ?? 'reports_to'],
    queryFn: ({ signal }) => processService.listManagers(currentProjectId ?? '', participantId ?? '', field, signal),
    enabled: !!currentProjectId && !!token && !!participantId,
  });
};

/** The people below somebody: their direct reports, or everybody below them. */
export const useReports = (participantId: string | null, depth: number | 'all', field?: string) => {
  const currentProjectId = useAppStore((state) => state.currentProjectId);
  const token = useAppStore((state) => state.token);
  return useQuery({
    queryKey: ['participants', currentProjectId, 'reports', participantId, field ?? 'reports_to', depth],
    queryFn: ({ signal }) =>
      processService.listReports(currentProjectId ?? '', participantId ?? '', depth, field, signal),
    enabled: !!currentProjectId && !!token && !!participantId,
  });
};

/** Offers an open task to whoever its step's rules find now. */
export const useOfferTaskAgain = () => {
  const queryClient = useQueryClient();
  const currentProjectId = useAppStore((state) => state.currentProjectId);
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => processService.offerTaskAgain(id, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['participants', currentProjectId] });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
    onError: (error: unknown) => {
      notifications.show({
        title: 'The task was not offered again',
        message: errorMessage(error, 'It is where it was.'),
        color: 'red',
      });
    },
  });
};
