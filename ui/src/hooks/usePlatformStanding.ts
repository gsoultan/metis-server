import { useQuery } from '@tanstack/react-query';

import type { PlatformStanding } from '../domain/platform';
import { raiseIfRefused } from '../services/raise';
import { requestJSON } from '../services/shared/rest';
import { useAppStore } from '../store/useAppStore';

/**
 * Kept apart from usePlatform so the menu, which every page draws, asks only
 * this and the rest of the Global pages load with them.
 */
export const platformStandingKey = ['platform', 'me'] as const;

/** What the signed-in account is on the platform: whether the Global pages are its to see. */
export function usePlatformStanding() {
  const token = useAppStore((state) => state.token);
  return useQuery({
    queryKey: platformStandingKey,
    queryFn: async ({ signal }) =>
      raiseIfRefused(await requestJSON<PlatformStanding & { err?: string }>('/platform/me', { signal })),
    enabled: !!token,
    staleTime: 60_000,
    // An engine without the platform team answers 404: the Global pages are then not shown.
    retry: false,
  });
}

/** Whether the account sees the Global pages at all. */
export function onTeam(s: PlatformStanding | undefined): boolean {
  return !!s && (!!s.role || !!s.named_by_operator);
}
