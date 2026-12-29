/**
 * An organization's people and groups: one record per person for the whole
 * organization, in any number of groups. A group is a division, department,
 * team or any kind the organization uses, and groups nest.
 */

import type { PersonPosition } from './units';

export type GroupRole = 'member' | 'head';

/** The kinds offered when a group is made or changed; any other word works too. */
export const GROUP_KINDS = ['Division', 'Department', 'Team'];

export interface PersonRef {
  id: string;
  username: string;
  display_name?: string;
}

export interface OrganizationRef {
  id: string;
  name: string;
}

export interface OrganizationGroup {
  id: string;
  name: string;
  kind?: string;
  parent_id?: string;
  /** The project the group was made in; empty for one made for the whole organization. */
  project_id?: string;
  /** People in the group itself, not in the groups inside it. */
  members: number;
  heads?: PersonRef[];
  /** Names it had before it was renamed. Steps that name one still reach it. */
  former_names?: string[];
}

export interface NewGroup {
  name: string;
  kind?: string;
  description?: string;
  parent_id?: string;
}

/** A change to a group: a field left out stays as it is. */
export interface GroupChange {
  /** Renames it. Its old name is kept, so steps that name it still reach it. */
  name?: string;
  kind?: string;
  parent_id?: string;
  to_top?: boolean;
}

export interface GroupMember {
  person: PersonRef;
  role: GroupRole;
  main: boolean;
}

export interface OrganizationPerson {
  id: string;
  username: string;
  display_name?: string;
  email?: string;
  external_id?: string;
  active: boolean;
  project_id?: string;
  groups?: string[];
  main_group?: string;
  /** Set for somebody whose home is another organization that shares them. */
  shared_from?: OrganizationRef;
  /** Who they report to in their main position; absent for nobody. */
  reports_to?: PersonRef;
  /** The projects whose people scope can give them work, by name. */
  projects?: ProjectRef[];
  /** Their values for the organization's person fields that the caller may read, by key. */
  fields?: Record<string, string>;
  /** Usernames they had before an import or a sync renamed them. Steps that name one still reach them. */
  former_names?: string[];
  /** For somebody shared with this organization: what it recorded to find them. */
  link?: SharedLink;
  /** For this organization's own people: their places in the organizations it shares them with, read only. */
  elsewhere?: PositionsElsewhere[];
}

/** What an organization recorded to find somebody another organization shares with it. */
export interface SharedLink {
  external_id?: string;
  email?: string;
  /** Absent until an import first recorded the ID or email. */
  linked_at?: string;
  linked_by?: string;
  /** The import that linked them: "import (csv)", "sync from HR database". */
  linked_via?: string;
}

/** A person's place in an organization their home shares them with. Whom they report to there is left out. */
export interface PositionsElsewhere {
  organization: OrganizationRef;
  external_id?: string;
  email?: string;
  positions: PersonPosition[];
}

/**
 * Says how a shared person was linked, or that they are not yet: "Linked by
 * admin on 27 Dec 2026, through import (csv)."
 */
export function linkSentence(link: SharedLink | undefined, formatDate: (iso: string) => string): string {
  if (!link?.linked_at) {
    return link?.external_id || link?.email
      ? 'Linked by an import before Metis recorded who linked them.'
      : 'Not linked yet. Your next import asks whether a row is them, unless the row has the ID or email you record here.';
  }
  const who = link.linked_by ? ` by ${link.linked_by}` : '';
  const how = link.linked_via ? `, through ${link.linked_via}` : '';
  return `Linked${who} on ${formatDate(link.linked_at)}${how}.`;
}

export interface ProjectRef {
  id: string;
  name: string;
}

export interface PersonShare {
  id: string;
  person: PersonRef;
  email?: string;
  from: OrganizationRef;
  to: OrganizationRef;
  shared_by: string;
  shared_at: string;
  accepted_by?: string;
  /** Empty while the share waits for the other organization. */
  accepted_at?: string;
  /** The unit they are shared through; such a share ends when they leave it. */
  unit?: { id: string; name: string };
}

export interface PersonShares {
  outgoing: PersonShare[];
  incoming: PersonShare[];
}

export interface ShareEnding {
  share: PersonShare;
  groups: number;
  projects: number;
  applied: boolean;
}

export const personName = (person: { display_name?: string; username: string }) => person.display_name || person.username;

/** Two letters for a person's avatar: the first of two words, or the first two. */
export function initials(person: { display_name?: string; username: string }): string {
  const words = personName(person).trim().split(/[\s._-]+/).filter(Boolean);
  const letters = words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? '').slice(0, 2);
  return letters.toUpperCase();
}

/** The badge colour of a group's kind. The common kinds keep one colour each. */
export function kindColour(kind?: string): string {
  switch ((kind ?? '').trim().toLowerCase()) {
    case 'division':
      return 'grape';
    case 'department':
    case 'dept':
      return 'indigo';
    case 'team':
      return 'teal';
    default:
      return 'gray';
  }
}

export const isHead = (group: OrganizationGroup, personId: string) =>
  (group.heads ?? []).some((head) => head.id === personId);

/**
 * Where a group sits: the names of the groups above it, top first. A loop in
 * the data stops the walk rather than hanging the page.
 */
export function groupPath(group: OrganizationGroup, byId: Map<string, OrganizationGroup>): string[] {
  const path: string[] = [];
  const seen = new Set<string>([group.id]);
  let parent = group.parent_id ? byId.get(group.parent_id) : undefined;
  while (parent && !seen.has(parent.id)) {
    path.unshift(parent.name);
    seen.add(parent.id);
    parent = parent.parent_id ? byId.get(parent.parent_id) : undefined;
  }
  return path;
}

export interface GroupNode {
  group: OrganizationGroup;
  children: GroupNode[];
}

/**
 * The groups as a tree, by name at each level. A group whose parent is not in
 * the list, or that sits in a loop, is drawn at the top so it is never lost.
 */
export function groupTree(groups: OrganizationGroup[]): GroupNode[] {
  const byId = new Map(groups.map((group) => [group.id, group]));
  const nodes = new Map(groups.map((group) => [group.id, { group, children: [] as GroupNode[] }]));
  const roots: GroupNode[] = [];
  for (const group of groups) {
    const node = nodes.get(group.id)!;
    const parent = group.parent_id ? nodes.get(group.parent_id) : undefined;
    if (parent && !inLoop(group, byId)) parent.children.push(node);
    else roots.push(node);
  }
  const byName = (a: GroupNode, b: GroupNode) => a.group.name.localeCompare(b.group.name);
  const sort = (list: GroupNode[]) => {
    list.sort(byName);
    list.forEach((node) => sort(node.children));
  };
  sort(roots);
  return roots;
}

function inLoop(group: OrganizationGroup, byId: Map<string, OrganizationGroup>): boolean {
  const seen = new Set<string>([group.id]);
  let parent = group.parent_id ? byId.get(group.parent_id) : undefined;
  while (parent) {
    if (seen.has(parent.id)) return true;
    seen.add(parent.id);
    parent = parent.parent_id ? byId.get(parent.parent_id) : undefined;
  }
  return false;
}

/** The ids of a group and every group inside it: the groups a move must not go into. */
export function groupAndBelow(groupId: string, groups: OrganizationGroup[]): Set<string> {
  const below = new Set<string>([groupId]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const group of groups) {
      if (group.parent_id && below.has(group.parent_id) && !below.has(group.id)) {
        below.add(group.id);
        grew = true;
      }
    }
  }
  return below;
}

/** How many people a group holds, counting the groups inside it. Someone in two of them counts twice. */
export function membersBelow(node: GroupNode): number {
  return node.children.reduce((sum, child) => sum + membersBelow(child), node.group.members);
}

/** What ending a share takes from the organization the person was shared with, in a sentence. */
export function shareEndingMessage(ending: ShareEnding): string {
  const name = personName(ending.share.person);
  const parts: string[] = [];
  if (ending.groups > 0) parts.push(`${ending.groups} ${ending.groups === 1 ? 'group' : 'groups'}`);
  if (ending.projects > 0) parts.push(`${ending.projects} ${ending.projects === 1 ? 'project' : 'projects'}`);
  const leaves = parts.length > 0 ? ` leaves ${parts.join(' and ')} of ${ending.share.to.name}, and` : '';
  return `${name}${leaves} stops getting work from ${ending.share.to.name}. ${ending.share.from.name} keeps everything of its own.`;
}

/** Whose former name it is: a unit's, or a person's username. */
export interface FormerNameOwner {
  kind: 'unit' | 'person';
  id: string;
}
