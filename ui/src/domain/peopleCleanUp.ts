import type { PeopleCleanUp, PersonUsage, PersonUse } from '../services/domains/participantService';

/** The most people the engine takes in one clean-up; more go in further requests. */
export const CLEAN_UP_BATCH = 500;

/** People nothing needs, and people something still needs, each alphabetical. */
export function splitByUse(people: readonly PersonUsage[]): { free: PersonUsage[]; needed: PersonUsage[] } {
  const byName = (a: PersonUsage, b: PersonUsage) => a.username.localeCompare(b.username);
  const free = people.filter((p) => p.uses.length === 0).sort(byName);
  const needed = people.filter((p) => p.uses.length > 0).sort(byName);
  return { free, needed };
}

/** One use in a few plain words. */
export function describeUse(use: PersonUse): string {
  const n = use.count ?? 0;
  switch (use.kind) {
    case 'open_task':
      return `${n} open ${n === 1 ? 'task' : 'tasks'}`;
    case 'run':
      return `${n} ${n === 1 ? 'request' : 'requests'} they started, still running`;
    case 'model':
      return `named in process ${use.name ?? ''}`.trim();
    case 'decision':
      return `named in decision ${use.name ?? ''}`.trim();
    case 'person':
      return `${use.name ?? 'somebody'} reports to them`;
    default:
      return 'in use';
  }
}

/** Every use of a person, joined for one line. */
export function describeUses(uses: readonly PersonUse[]): string {
  return uses.map(describeUse).join(' · ');
}

/** Splits ids into requests the engine accepts. */
export function batches<T>(items: readonly T[], size = CLEAN_UP_BATCH): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

/** Adds one request's result to the ones before it. */
export function mergeCleanUps(a: PeopleCleanUp, b: PeopleCleanUp): PeopleCleanUp {
  return { removed: [...a.removed, ...b.removed], kept: [...(a.kept ?? []), ...(b.kept ?? [])] };
}
