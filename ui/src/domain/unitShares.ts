import type { OrganizationRef, PersonRef } from './organizationPeople';

/** One of an organization's units, by name. */
export interface UnitRef {
  id: string;
  name: string;
}

/** Somebody in a shared unit the share does not reach, and why. */
export interface UnitShareGap {
  person: PersonRef;
  reason: string;
}

/**
 * A unit one organization shares with another. Once accepted, everybody in the
 * unit and the units inside it is shared: who joins later is shared too, and
 * who leaves stops being shared.
 */
export interface UnitShare {
  id: string;
  unit: UnitRef;
  from: OrganizationRef;
  to: OrganizationRef;
  shared_by: string;
  shared_at: string;
  accepted_by?: string;
  /** Empty while the share waits for the other organization. */
  accepted_at?: string;
  /** The home organization's people in the unit now. */
  people: number;
  not_shared?: UnitShareGap[];
}

export interface UnitShares {
  outgoing: UnitShare[];
  incoming: UnitShare[];
}

export interface UnitShareEnding {
  share: UnitShare;
  people: number;
  groups: number;
  projects: number;
  applied: boolean;
}

export const peopleCount = (n: number) => (n === 1 ? '1 person' : `${n} people`);

/** What ending a unit share takes from the organization it was made with, in a sentence. */
export function unitShareEndingMessage(ending: UnitShareEnding): string {
  const { share } = ending;
  if (!share.accepted_at) {
    return `${share.to.name} has not accepted ${share.unit.name} yet, so nobody is shared through it and nothing changes there.`;
  }
  const places: string[] = [];
  if (ending.groups > 0) places.push(`${ending.groups} ${ending.groups === 1 ? 'unit' : 'units'}`);
  if (ending.projects > 0) places.push(`${ending.projects} ${ending.projects === 1 ? 'project' : 'projects'}`);
  const leave = places.length > 0 ? ` They leave ${places.join(' and ')} of ${share.to.name}.` : '';
  return `${peopleCount(ending.people)} of ${share.unit.name} stop getting work from ${share.to.name}.${leave} Anyone shared on their own stays shared, and ${share.from.name} keeps everything of its own.`;
}
