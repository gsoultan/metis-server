import type { ImportProblem, ImportSummary, Participant, ParticipantSource } from './participantImport';

/**
 * Syncing People from a directory by hand: all of it, or one person.
 *
 * Where somebody sits is read from the directory only when its mapping names
 * the unit, title, manager or roles. These are those mapping keys, as the
 * engine names them, and what the setup form calls them.
 */
export const PLACE_MAPPING = [
  { key: 'unit', label: 'Unit', hint: 'The unit they sit in. Must already exist on the Units tab.' },
  { key: 'title', label: 'Title', hint: 'Their job title in that unit.' },
  { key: 'reports_to', label: 'Reports to', hint: "Their manager's username." },
  { key: 'roles', label: 'Roles', hint: 'A list, or names split by ";". Must already exist on the Roles tab.' },
] as const;

export type PlaceKey = (typeof PLACE_MAPPING)[number]['key'];

/** A source's mapping, keyed by the Metis name. */
export function mappingOf(source: Pick<ParticipantSource, 'config'> | undefined): Record<string, string> {
  const raw = source?.config?.mapping;
  if (!raw || typeof raw !== 'object') return {};
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof value === 'string' && value.trim() !== '') out[key] = value;
  }
  return out;
}

/**
 * A mapping with the place keys set to what the form says, every other key
 * kept: the form shows only these four, and saving it must not lose the rest.
 */
export function withPlaceMapping(mapping: Record<string, string>, place: Partial<Record<PlaceKey, string>>): Record<string, string> {
  const out = { ...mapping };
  for (const { key } of PLACE_MAPPING) {
    const value = place[key]?.trim() ?? '';
    if (value === '') delete out[key];
    else out[key] = value;
  }
  return out;
}

/** The sources a person can be synced from now: the one that wrote them, if it still exists and runs. */
export function sourceOf(person: Pick<Participant, 'synced_from'>, sources: ParticipantSource[]): ParticipantSource | undefined {
  if (!person.synced_from) return undefined;
  return sources.find((source) => source.id === person.synced_from);
}

/** The sources "Sync all now" reads: every one that is switched on. */
export function runnableSources(sources: ParticipantSource[]): ParticipantSource[] {
  return sources.filter((source) => source.enabled);
}

/** Whether a role was given by the directory, so the next sync can take it away. */
export function fromDirectory(person: Pick<Participant, 'directory_roles'>, role: string): boolean {
  return (person.directory_roles ?? []).includes(role);
}

/** What several syncs did, added up, for one result. */
export function combine(results: Array<ImportSummary & { deactivated?: number }>): ImportSummary & { deactivated: number } {
  const out: ImportSummary & { deactivated: number } = {
    created: 0, updated: 0, unchanged: 0, groups: 0, moved: 0, deactivated: 0,
    changes: [], notes: [], problems: [],
  };
  for (const r of results) {
    out.created += r.created;
    out.updated += r.updated;
    out.unchanged = (out.unchanged ?? 0) + (r.unchanged ?? 0);
    out.groups += r.groups;
    out.moved = (out.moved ?? 0) + (r.moved ?? 0);
    out.deactivated += r.deactivated ?? 0;
    out.changes = [...(out.changes ?? []), ...(r.changes ?? [])];
    out.notes = [...(out.notes ?? []), ...(r.notes ?? [])];
    out.problems = [...(out.problems ?? []), ...(r.problems ?? [])];
    out.changes_cut = out.changes_cut || r.changes_cut;
  }
  return out;
}

/** Everything that needs somebody to look: rows not written, then rows written with something left as it was. */
export function needALook(summary: ImportSummary): ImportProblem[] {
  return [...(summary.problems ?? []), ...(summary.notes ?? [])];
}
