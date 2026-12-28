/**
 * Units, the positions people hold in them, and the work roles they hold.
 *
 * A unit is a part of the organization (a division, a department, a section)
 * and can sit inside another, so the hierarchy shows. A person holds a
 * position in each unit they sit in: a title there, who they report to there,
 * whether they head it, and optionally when the position starts and ends. One
 * position is their main one, the one "the starter's unit" means.
 *
 * Work roles are what somebody can be given work as, across units: Approver,
 * Buyer. They grant nothing; a step can offer work to whoever holds one.
 */

/** A person as a unit or a position names them. */
export interface PersonRef {
  id: string;
  username: string;
  display_name?: string;
}

/** One of the organization's units, as the server lists it. */
export interface Unit {
  id: string;
  name: string;
  /** A label such as Division or Department; empty for none. */
  kind?: string;
  /** The unit it sits in; absent at the top. */
  parent_id?: string;
  /** The project it was made in; absent for one made for the whole organization. */
  project_id?: string;
  /** People in the unit itself, not in units inside it. */
  members: number;
  heads: PersonRef[];
  /** Names the unit had before it was renamed. Steps that name one still reach it. */
  former_names?: string[];
}

/** A person's position in one unit, as the unit's people list shows it. */
export interface UnitMember {
  person: PersonRef;
  role: 'member' | 'head';
  main: boolean;
  title?: string;
  reports_to?: PersonRef;
  valid_from?: string;
  valid_until?: string;
  /** Whether they hold it now: one past its end is listed but no longer counts. */
  held: boolean;
}

/** One position a person holds, as their record lists it. */
export interface PersonPosition {
  group_id: string;
  group_name: string;
  head: boolean;
  main: boolean;
  title?: string;
  reports_to?: PersonRef;
  valid_from?: string;
  valid_until?: string;
  held: boolean;
  /** A directory sync gave this position: its next sync moves or ends it. */
  from_directory?: boolean;
}

/** What a position is set to. */
export interface PositionInput {
  role: 'member' | 'head';
  main: boolean;
  title?: string;
  reports_to_id?: string;
  valid_from?: string;
  valid_until?: string;
}

/** A work role, with how many people hold it. */
export interface WorkRole {
  id: string;
  name: string;
  description?: string;
  holders: number;
}

/** The longest title, role name and unit name the engine keeps. */
export const MAX_TITLE_LENGTH = 120;
export const MAX_ROLE_NAME_LENGTH = 80;
export const MAX_UNIT_NAME_LENGTH = 100;

/** The types a unit is suggested to be; any other can be typed. */
export const UNIT_KINDS = ['Company', 'Division', 'Department', 'Section'];

/** The kinds a unit can be: the usual ones, then any other the organization uses. */
export function unitKinds(units: readonly Unit[]): string[] {
  const kinds = [...UNIT_KINDS];
  for (const unit of units) {
    const kind = unit.kind?.trim();
    if (kind && !kinds.some((known) => known.toLowerCase() === kind.toLowerCase())) kinds.push(kind);
  }
  return kinds;
}

/** A unit with the units inside it, for drawing the tree. */
export interface UnitNode {
  unit: Unit;
  depth: number;
  children: UnitNode[];
}

/**
 * The units as a tree, each level by name. A unit whose parent is not listed
 * sits at the top, so nothing is lost when the list is partial.
 */
export function unitTree(units: readonly Unit[]): UnitNode[] {
  const ids = new Set(units.map((unit) => unit.id));
  const byParent = new Map<string, Unit[]>();
  for (const unit of units) {
    const parent = unit.parent_id && ids.has(unit.parent_id) ? unit.parent_id : '';
    byParent.set(parent, [...(byParent.get(parent) ?? []), unit]);
  }
  const build = (parent: string, depth: number, seen: Set<string>): UnitNode[] =>
    (byParent.get(parent) ?? [])
      .filter((unit) => !seen.has(unit.id))
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((unit) => ({ unit, depth, children: build(unit.id, depth + 1, new Set([...seen, unit.id])) }));
  return build('', 0, new Set());
}

/** The tree in reading order, each unit once, for a list. */
export function flatTree(nodes: readonly UnitNode[]): UnitNode[] {
  return nodes.flatMap((node) => [node, ...flatTree(node.children)]);
}

/** A unit's path from the top, as "Company › Finance › Payables". */
export function unitPath(unitId: string, units: readonly Unit[]): string {
  const byId = new Map(units.map((unit) => [unit.id, unit]));
  const names: string[] = [];
  let current = byId.get(unitId);
  while (current && names.length < 20) {
    names.unshift(current.name);
    current = current.parent_id ? byId.get(current.parent_id) : undefined;
  }
  return names.join(' › ');
}

/** Every unit inside one, at any depth, so a move into one of them is not offered. */
export function unitsInside(unitId: string, units: readonly Unit[]): Set<string> {
  const inside = new Set<string>();
  let frontier = [unitId];
  while (frontier.length > 0) {
    const next = units.filter((unit) => unit.parent_id && frontier.includes(unit.parent_id) && !inside.has(unit.id));
    next.forEach((unit) => inside.add(unit.id));
    frontier = next.map((unit) => unit.id);
  }
  return inside;
}

/** The units a unit may move into: none of itself or what is inside it. */
export function parentChoices(unitId: string | null, units: readonly Unit[]): { value: string; label: string }[] {
  const blocked = unitId ? new Set([unitId, ...unitsInside(unitId, units)]) : new Set<string>();
  return flatTree(unitTree(units))
    .filter((node) => !blocked.has(node.unit.id))
    .map((node) => ({ value: node.unit.id, label: unitPath(node.unit.id, units) }));
}

/** The position a person's main unit, title and manager are read from: the main one held, or the only one held. */
export function mainPosition(positions: readonly PersonPosition[] | undefined): PersonPosition | undefined {
  const held = (positions ?? []).filter((position) => position.held);
  return held.find((position) => position.main) ?? (held.length === 1 ? held[0] : undefined);
}

/** A person as a short name: their display name, or their username. */
export function personName(person: PersonRef | undefined): string {
  return person ? person.display_name || person.username : '';
}

/** A position in words, for a row: "Accountant, Finance". */
export function positionLabel(position: Pick<PersonPosition, 'title' | 'group_name'>): string {
  return position.title ? `${position.title}, ${position.group_name}` : position.group_name;
}

/** What is wrong with a position before it is saved, or null. */
export function positionProblem(input: PositionInput, personId: string): string | null {
  if ((input.title ?? '').trim().length > MAX_TITLE_LENGTH) return `A title is at most ${MAX_TITLE_LENGTH} characters.`;
  if (input.reports_to_id && input.reports_to_id === personId) return 'A person cannot report to themselves.';
  if (input.valid_from && input.valid_until && Date.parse(input.valid_until) <= Date.parse(input.valid_from)) {
    return 'The end comes after the start.';
  }
  return null;
}

/** The position as the server takes it: trimmed, empty values left out. */
export function positionToSave(input: PositionInput): PositionInput {
  const title = (input.title ?? '').trim();
  return {
    role: input.role,
    main: input.main,
    ...(title ? { title } : {}),
    ...(input.reports_to_id ? { reports_to_id: input.reports_to_id } : {}),
    ...(input.valid_from ? { valid_from: input.valid_from } : {}),
    ...(input.valid_until ? { valid_until: input.valid_until } : {}),
  };
}

/** A unit member as the position it is, for editing. */
export function positionOfMember(member: UnitMember | PersonPosition): PositionInput {
  const head = 'role' in member ? member.role === 'head' : member.head;
  return {
    role: head ? 'head' : 'member',
    main: member.main,
    title: member.title ?? '',
    reports_to_id: member.reports_to?.id,
    valid_from: member.valid_from,
    valid_until: member.valid_until,
  };
}

/**
 * Who a new position in a unit is suggested to report to: a head of the unit,
 * or else of the nearest unit above with one. Never the person themselves.
 */
export function suggestedManager(unitId: string, units: readonly Unit[], personId: string): PersonRef | undefined {
  const byId = new Map(units.map((unit) => [unit.id, unit]));
  let current = byId.get(unitId);
  for (let depth = 0; current && depth < 20; depth++) {
    const head = current.heads.find((person) => person.id !== personId);
    if (head) return head;
    current = current.parent_id ? byId.get(current.parent_id) : undefined;
  }
  return undefined;
}

/** Role names typed or picked, trimmed, without blanks or repeats in any case. */
export function rolesToSave(names: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of names) {
    const name = raw.trim();
    if (name === '' || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    out.push(name);
  }
  return out;
}

/** A day as a date picker holds it, "2026-07-01", from a time the server sent. */
export function dayOf(time: string | undefined): string | null {
  return time ? time.slice(0, 10) : null;
}

/** The start of a day, as the server takes a time: "2026-07-01T00:00:00Z". */
export function timeOfDay(day: string | Date | null | undefined): string | undefined {
  if (!day) return undefined;
  const text = typeof day === 'string' ? day.slice(0, 10) : day.toISOString().slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? `${text}T00:00:00Z` : undefined;
}

/** People to pick from, by id: active ones, with their username beside a display name. */
export function personChoices(people: readonly PersonRef[], leaveOut?: string): { value: string; label: string }[] {
  return people
    .filter((person) => person.id !== leaveOut)
    .map((person) => ({
      value: person.id,
      label: person.display_name ? `${person.display_name} (${person.username})` : person.username,
    }));
}
