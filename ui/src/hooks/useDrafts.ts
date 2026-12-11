/**
 * The project's processes being designed, for the process list: each saved
 * on the server before anybody deploys it.
 */
import { useQuery } from '@tanstack/react-query';

import { listDrafts } from '../services/domains/definitionDraftService';
import { useAppStore } from '../store/useAppStore';
import { DRAFTS_QUERY_KEY } from './useServerDraft';

export function useDrafts() {
  const projectId = useAppStore((state) => state.currentProjectId);
  const token = useAppStore((state) => state.token);
  return useQuery({
    queryKey: [DRAFTS_QUERY_KEY, projectId, 'list'],
    queryFn: ({ signal }) => listDrafts(projectId as string, signal),
    enabled: !!projectId && !!token,
  });
}
