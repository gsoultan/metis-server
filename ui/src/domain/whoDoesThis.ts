/**
 * "Who does this" as one list of filters.
 *
 * Every step names who does it the same way: a list of filters a person must
 * all pass. Person is a filter like the others (is one of, is the starter's
 * manager, is the head of the starter's unit), and so are Unit, Title, Roles,
 * Reports to and the project's own fields.
 *
 * Simple lists are saved as standard BPMN, so a plain model stays portable: a
 * list of people as candidate users, or as the assignee when it is one person
 * and the step gives it straight to them; a list of units as candidate
 * groups. Anything else is saved as the engine's people-match rule.
 */
import type { BPMNNodeData } from '../types/bpmn';
import { asText, asTextList } from '../types/bpmn';
import {
  conditionFor,
  MATCH_USERNAME,
  newPeopleMatch,
  PEOPLE_MATCH_PROPERTY,
  peopleMatchOf,
  type MatchCondition,
  type MatchPick,
  type PeopleMatch,
  type PersonField,
} from './personFields';

/** A rule list whose people are everyone any of its rules finds. */
const PICK_ALL: MatchPick = 'all';

/** The pseudo-fields the engine reads for a unit test and a head test. */
export const MATCH_GROUP = 'group';
export const MATCH_GROUP_ROLE = 'group_role';

/** The built-in details every person has, read from their positions and roles. */
export const MATCH_TITLE = 'title';
export const MATCH_REPORTS_TO = 'reports_to';
export const MATCH_ROLES = 'roles';

/** What a filter tests. */
export type FilterKind = 'person' | 'unit' | 'roles' | 'field';

export const FILTER_KIND_LABELS: Record<FilterKind, string> = {
  person: 'Person',
  unit: 'Unit',
  roles: 'Roles',
  field: 'A detail',
};

/** The ways a Person filter can name somebody. */
export type PersonTest = 'one_of' | 'starters_manager' | 'head_of_starters' | 'same_as_person';

export const PERSON_TEST_LABELS: Record<PersonTest, string> = {
  one_of: 'is one of',
  starters_manager: "is the starter's manager",
  head_of_starters: "is the head of the starter's unit",
  same_as_person: 'is the person in a process value',
};

/** The ways a Unit filter can test a person. */
export type UnitTest = 'in' | 'in_or_inside' | 'head_of';

export const UNIT_TEST_LABELS: Record<UnitTest, string> = {
  in: 'is any of',
  in_or_inside: 'is in or inside any of',
  head_of: 'heads',
};

/**
 * The project's fields with the built-in Title and Reports to, which every
 * person has from their positions. A project that defined its own field under
 * one of those keys keeps it, as the engine does.
 */
export function withBuiltinFields(fields: readonly PersonField[]): PersonField[] {
  const builtin: PersonField[] = [
    { key: MATCH_TITLE, label: 'Title', kind: 'text' },
    { key: MATCH_REPORTS_TO, label: 'Reports to', kind: 'person' },
  ];
  const own = new Set(fields.map((field) => field.key));
  return [...builtin.filter((field) => !own.has(field.key)), ...fields];
}

/** What kind of filter a condition is. */
export function filterKindOf(condition: MatchCondition): FilterKind {
  if (condition.field === MATCH_USERNAME) return 'person';
  if (condition.field === MATCH_GROUP_ROLE) return condition.op === 'head_of_starters' ? 'person' : 'unit';
  if (condition.field === MATCH_GROUP) return 'unit';
  if (condition.field === MATCH_ROLES) return 'roles';
  return 'field';
}

/** How a Person filter names somebody. */
export function personTestOf(condition: MatchCondition): PersonTest {
  if (condition.op === 'head_of_starters') return 'head_of_starters';
  if (condition.op === 'same_as_starter') return 'starters_manager';
  if (condition.op === 'same_as_person') return 'same_as_person';
  return 'one_of';
}

/** A Person filter that names somebody the way given. */
export function personFilter(test: PersonTest, current?: MatchCondition): MatchCondition {
  switch (test) {
    case 'starters_manager':
      return { field: MATCH_USERNAME, op: 'same_as_starter', starter_field: MATCH_REPORTS_TO };
    case 'head_of_starters':
      return { field: MATCH_GROUP_ROLE, op: 'head_of_starters' };
    case 'same_as_person':
      return { field: MATCH_USERNAME, op: 'same_as_person', variable: current?.variable };
    default:
      return { field: MATCH_USERNAME, op: 'one_of', values: current?.values ?? [] };
  }
}

/** A Unit filter testing the way given, keeping the units already chosen. */
export function unitFilter(test: UnitTest, current?: MatchCondition): MatchCondition {
  const chosen = [...(current?.values ?? []), ...(current?.value ? [current.value] : [])];
  if (test === 'head_of') return { field: MATCH_GROUP_ROLE, op: 'head_of', value: chosen[0] ?? '' };
  return { field: MATCH_GROUP, op: test, values: chosen };
}

/** A new filter of a kind, nothing chosen yet. */
export function newFilter(kind: FilterKind, fields: readonly PersonField[]): MatchCondition {
  switch (kind) {
    case 'person':
      return personFilter('one_of');
    case 'unit':
      return unitFilter('in');
    case 'roles':
      return { field: MATCH_ROLES, op: 'one_of', values: [] };
    default:
      return conditionFor(withBuiltinFields(fields)[0].key, withBuiltinFields(fields));
  }
}

/** What is wrong with a Person, Unit or Roles filter, or null. A detail is checked as a condition. */
export function filterProblem(condition: MatchCondition): string | null {
  const kind = filterKindOf(condition);
  if (kind === 'field') return null;
  if (condition.op === 'one_of' || condition.op === 'in' || condition.op === 'in_or_inside') {
    return (condition.values ?? []).length === 0 && !condition.value ? 'Choose at least one.' : null;
  }
  if (condition.op === 'head_of' && !condition.value) return 'Choose a unit.';
  if (condition.op === 'same_as_person' && !/^[A-Za-z_][A-Za-z0-9_]*$/.test(condition.variable ?? '')) {
    return 'Name the process value that holds a username.';
  }
  return null;
}

/** Who a step names, read as filters. */
export interface Who {
  filters: MatchCondition[];
  /** One person, given the task straight away rather than offered it. */
  direct: boolean;
  /** The rule the step keeps, when it is saved as one: its options ride along. */
  match?: PeopleMatch;
  /** Rules for different requests: edited in the rules editor, not as one list. */
  advanced: boolean;
  /** A person need pass only one filter, not every one. */
  any: boolean;
}

/** A rule list that is just the filters, any one of which lets a person in. */
function anyOf(match: PeopleMatch): MatchCondition[] | undefined {
  const rules = match.rules ?? [];
  if (match.pick !== PICK_ALL || rules.length < 2) return undefined;
  const plain = rules.every((rule) => !rule.name && (rule.when ?? []).length === 0 && (rule.where ?? []).length === 1);
  return plain ? rules.map((rule) => (rule.where ?? [])[0]) : undefined;
}

/** Who a step names, from its settings. Derived on every render, never held. */
export function whoOf(data: BPMNNodeData, allowMatch: boolean): Who {
  const match = allowMatch ? peopleMatchOf(data[PEOPLE_MATCH_PROPERTY]) : undefined;
  if (match) {
    const anyFilters = anyOf(match);
    if (anyFilters) return { filters: anyFilters, direct: false, match, advanced: false, any: true };
    const rules = match.rules ?? [];
    const advanced = rules.length > 1 || (rules.length === 1 && (!!rules[0].name || (rules[0].when ?? []).length > 0));
    const filters = rules.length === 1 && !advanced ? rules[0].where ?? [] : match.where;
    return { filters, direct: false, match, advanced, any: false };
  }
  const assignee = asText(data.assignee);
  const users = asTextList(data.candidateUsers);
  const groups = asTextList(data.candidateGroups);
  const filters: MatchCondition[] = [];
  if (assignee) filters.push({ field: MATCH_USERNAME, op: 'one_of', values: [assignee] });
  else if (users.length > 0) filters.push({ field: MATCH_USERNAME, op: 'one_of', values: users });
  if (groups.length > 0) filters.push({ field: MATCH_GROUP, op: 'in', values: groups });
  // BPMN offers a step to its candidate users and its candidate groups alike.
  return { filters, direct: !!assignee, advanced: false, any: !allowMatch || (!assignee && users.length > 0 && groups.length > 0) };
}

const NO_ONE = { assignee: '', candidateUsers: [] as string[], candidateGroups: [] as string[] };

/** Whether a filter is a plain list of people, as BPMN's candidate users. */
function plainPeople(condition: MatchCondition): boolean {
  return condition.field === MATCH_USERNAME && condition.op === 'one_of' && (condition.values ?? []).length > 0;
}

/** Whether a filter is a plain list of units, as BPMN's candidate groups. */
function plainUnits(condition: MatchCondition): boolean {
  return condition.field === MATCH_GROUP && condition.op === 'in' && !condition.value && (condition.values ?? []).length > 0;
}

/**
 * The settings for a list of filters: standard BPMN where the list is that
 * simple, the people-match rule otherwise. A step that cannot keep a rule (a
 * manual step) keeps only people and units, either of whom may take it.
 * With any, a person need pass only one filter: plain people and units stay
 * standard candidate users and groups, anything else is one rule per filter,
 * every one of which is asked.
 */
export function whoUpdate(
  filters: MatchCondition[],
  direct: boolean,
  match: PeopleMatch | undefined,
  allowMatch: boolean,
  any = false,
): Partial<BPMNNodeData> {
  const noMatch = allowMatch ? { [PEOPLE_MATCH_PROPERTY]: undefined } : {};
  const only = filters.length === 1 ? filters[0] : undefined;
  if (filters.length === 0) return { ...NO_ONE, ...noMatch };
  if (only && plainPeople(only)) {
    const values = only.values ?? [];
    return direct && values.length === 1
      ? { ...NO_ONE, assignee: values[0], ...noMatch }
      : { ...NO_ONE, candidateUsers: values, ...noMatch };
  }
  if (only && plainUnits(only)) return { ...NO_ONE, candidateGroups: only.values ?? [], ...noMatch };
  if (!allowMatch) return standardEither(filters, noMatch);
  if (any && plainEither(filters)) return standardEither(filters, noMatch);
  const base = match ?? newPeopleMatch([]);
  const rule: PeopleMatch = any
    ? { ...base, where: [], rules: filters.map((filter) => ({ where: [filter] })), pick: PICK_ALL, escalate_after: undefined }
    : { ...base, where: filters, rules: undefined, pick: undefined };
  return { ...NO_ONE, assignmentMode: 'match', [PEOPLE_MATCH_PROPERTY]: rule };
}

/** Whether the filters are one plain list of people and one of units, which BPMN offers alike. */
function plainEither(filters: readonly MatchCondition[]): boolean {
  return (
    filters.length === 2 &&
    filters.some(plainPeople) &&
    filters.some(plainUnits)
  );
}

/** Standard candidate users and groups, from the people and unit filters. */
function standardEither(filters: readonly MatchCondition[], noMatch: Partial<BPMNNodeData>): Partial<BPMNNodeData> {
  return {
    ...NO_ONE,
    candidateUsers: filters.filter((f) => f.field === MATCH_USERNAME).flatMap((f) => f.values ?? []),
    candidateGroups: filters.filter((f) => f.field === MATCH_GROUP).flatMap((f) => f.values ?? []),
    ...noMatch,
  };
}

/** Whether "give it straight to them" applies: the filters name exactly one person. */
export function namesOnePerson(filters: readonly MatchCondition[]): boolean {
  return filters.length === 1 && plainPeople(filters[0]) && (filters[0].values ?? []).length === 1;
}

/** How the filters are saved, for the line under them. */
export function savedAs(filters: readonly MatchCondition[], direct: boolean, any = false): string {
  if (filters.length === 0) return 'Nobody is named: only administrators and operators can take it.';
  const only = filters.length === 1 ? filters[0] : undefined;
  if (only && plainPeople(only)) {
    return direct && (only.values ?? []).length === 1
      ? 'Saved as the assignee: it goes straight to them.'
      : 'Saved as candidate users: one of them takes it.';
  }
  if (only && plainUnits(only)) return 'Saved as candidate groups: anyone in the units can take it.';
  if (any && plainEither(filters)) return 'Saved as candidate users and groups: any of them can take it.';
  return any
    ? 'A person must pass at least one filter. Worked out when the step is reached.'
    : 'A person must pass every filter. Worked out when the step is reached.';
}
