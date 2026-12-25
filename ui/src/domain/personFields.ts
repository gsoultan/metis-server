/**
 * The facts a project keeps about its people, and the rules that offer a step
 * to the people whose facts match.
 *
 * A field is defined once for the project, a department say, and each person
 * has a value for it. A user step can then say who should get it in those
 * terms: "department is the starter's department, grade is at least
 * Supervisor". The engine reads the rule when the step is reached and offers
 * the task to everybody who matches.
 */

export const PERSON_FIELD_KINDS = ['text', 'choice', 'yes_no', 'person', 'number'] as const;
export type PersonFieldKind = (typeof PERSON_FIELD_KINDS)[number];

export const PERSON_FIELD_KIND_LABELS: Record<PersonFieldKind, { label: string; hint: string }> = {
  text: { label: 'Text', hint: 'Any short value, like a location.' },
  choice: {
    label: 'Choice',
    hint: 'One of a list you manage, like a grade or a unit. The order is used by "at least".',
  },
  yes_no: { label: 'Yes or no', hint: 'Like "is a team head".' },
  person: { label: 'Person', hint: "Another person's username, like who they report to." },
  number: { label: 'Number', hint: 'A number, like a spending limit. Rules can test above, below and between.' },
};

/** Who may read a field's values. */
export type FieldVisibilityWho = 'everyone' | 'designers' | 'admins' | 'roles';

export const FIELD_VISIBILITY_LABELS: Record<FieldVisibilityWho, string> = {
  everyone: 'Everyone who can see People',
  designers: 'Designers and administrators',
  admins: 'Administrators only',
  roles: 'Chosen roles',
};

/** Who may read a field's values, as the engine keeps it. Only an administrator changes it. */
export interface FieldVisibility {
  who?: FieldVisibilityWho;
  roles?: string[];
  /** Show the values in the words that say who a task went to and why. */
  show_in_matches?: boolean;
}

/** Whether some readers of People may not read the field's values. */
export function isRestricted(visibility: FieldVisibility | undefined): boolean {
  return !!visibility?.who && visibility.who !== 'everyone';
}

/** One fact a project keeps about its people, as the API returns it. */
export interface PersonField {
  id?: string;
  key: string;
  label: string;
  kind: PersonFieldKind;
  /** What a choice field allows, in order. */
  options?: string[];
  position?: number;
  /** Who may read the values. Left out when saving, the field keeps its own. */
  visibility?: FieldVisibility;
}

/** What a field's key may be: the name a rule and a decision table use. */
export const FIELD_KEY_PATTERN = /^[a-z][a-z0-9_]{0,39}$/;

/** The most options one choice field may offer, as the engine allows. */
export const MAX_FIELD_OPTIONS = 200;

/** A key made from a label, for a field being defined: "Cost centre" → cost_centre. */
export function keyFromLabel(label: string): string {
  const key = label
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^[^a-z]+/, '')
    .replace(/_+$/, '')
    .slice(0, 40);
  return key;
}

/** Options typed one per line, trimmed, without blanks or repeats. */
export function optionsFromText(text: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const line of text.split('\n')) {
    const option = line.trim();
    if (option === '' || seen.has(option.toLowerCase())) continue;
    seen.add(option.toLowerCase());
    out.push(option);
  }
  return out;
}

/** What is wrong with a field before it is saved, or null when nothing is. */
export function fieldProblem(field: Pick<PersonField, 'key' | 'label' | 'kind' | 'options'>): string | null {
  if (field.label.trim() === '') return 'Give the field a name.';
  if (!FIELD_KEY_PATTERN.test(field.key)) {
    return 'The key starts with a letter and uses only lowercase letters, digits and underscores.';
  }
  if (field.kind === 'choice') {
    const count = field.options?.length ?? 0;
    if (count === 0) return 'A choice field needs at least one option.';
    if (count > MAX_FIELD_OPTIONS) return `A choice field has at most ${MAX_FIELD_OPTIONS} options.`;
  }
  return null;
}

/** The import target a field is mapped to. */
export function importTargetOf(key: string): `field.${string}` {
  return `field.${key}`;
}

// ─── People who match ────────────────────────────────────────────────────────

/** The node property a rule is kept under, as the engine reads it. */
export const PEOPLE_MATCH_PROPERTY = 'people_match';

/** The pseudo-field a rule can compare a person's username with. */
export const MATCH_USERNAME = 'username';

export const MATCH_OPS = [
  'is',
  'one_of',
  'at_least',
  'same_as_starter',
  'same_as_person',
  'is_yes',
  'is_no',
  'above',
  'below',
  'between',
  'from_variable',
  'in',
  'in_or_inside',
  'head_of',
  'head_of_starters',
] as const;
export type MatchOp = (typeof MATCH_OPS)[number];

export const MATCH_OP_LABELS: Record<MatchOp, string> = {
  is: 'is',
  one_of: 'is one of',
  at_least: 'is at least',
  same_as_starter: "is the starter's",
  same_as_person: 'is the same as for the person in',
  is_yes: 'is yes',
  is_no: 'is no',
  above: 'is above',
  below: 'is below',
  between: 'is between',
  from_variable: 'is the value of',
  in: 'is in',
  in_or_inside: 'is in or inside',
  head_of: 'heads',
  head_of_starters: "heads the starter's unit",
};

export type StarterDetails = 'at_start' | 'now';

/** One condition: a person matches when every condition of the rule holds. */
export interface MatchCondition {
  field: string;
  op: MatchOp;
  value?: string;
  values?: string[];
  /** For same_as_starter: the starter's field, when it is another field. */
  starter_field?: string;
  /** For same_as_person and from_variable: the run variable read. */
  variable?: string;
  /** The upper end of between, with value the lower. */
  to?: string;
  /** For same_as_starter on a person field: how many levels up, 2 being the manager's manager. */
  levels?: number;
}

/** The comparisons a request condition can make. */
export const REQUEST_OPS = ['is', 'one_of', 'at_least', 'above', 'below', 'between', 'is_yes', 'is_no'] as const;
export type RequestOp = (typeof REQUEST_OPS)[number];

/** One test of the request: a process value, or a field of the person who started it. */
export interface RequestCondition {
  variable?: string;
  starter?: string;
  op: RequestOp;
  value?: string;
  values?: string[];
  to?: string;
}

/** One rule: when the request is like this, offer the step to people like that. */
export interface MatchRule {
  name?: string;
  when?: RequestCondition[];
  where?: MatchCondition[];
}

export type MatchPick = 'first' | 'all';

/** A step's rule for who should get it. */
export interface PeopleMatch {
  /** One rule, as written before rules could be listed. Rules wins when both are set. */
  where: MatchCondition[];
  /** Rules tried in order. */
  rules?: MatchRule[];
  /** first (the default): the first rule for the request that finds somebody; all: everyone any rule finds. */
  pick?: MatchPick;
  /** Offer it only to members of this team. */
  team?: string;
  include_starter?: boolean;
  exclude_deciders?: boolean;
  fallback_group?: string;
  starter_details?: StarterDetails;
  /** An ISO 8601 duration, like PT8H: a task nobody claims goes to the next rule. */
  escalate_after?: string;
  /** Leave out people marked away. */
  skip_away?: boolean;
}

/** The most conditions one rule may hold, as the engine allows. */
export const MAX_MATCH_CONDITIONS = 10;

/** The most rules one step may list, as the engine allows. */
export const MAX_MATCH_RULES = 20;

/** The most levels up a manager chain may go, as the engine allows. */
export const MAX_MATCH_LEVELS = 10;

/** The step's rules in order: its rules, or its conditions as the one rule. */
export function ruleListOf(match: PeopleMatch): MatchRule[] {
  if (match.rules && match.rules.length > 0) return match.rules;
  if (match.where.length > 0) return [{ where: match.where }];
  return [];
}

/** The match with its rules listed, so a step written with one rule can grow more. */
export function withRules(match: PeopleMatch, rules: MatchRule[]): PeopleMatch {
  return { ...match, where: [], rules };
}

/** Who a rule offered a task to, or would, and why, as the engine says it. */
export interface MatchOutcome {
  usernames?: string[];
  fallback_group?: string;
  nobody?: string;
  rule?: string;
  rule_number?: number;
  rule_name?: string;
  tried?: { number: number; name?: string; why: string }[];
}

/** The comparisons a field of a kind can make, in the order they are offered. */
export function opsFor(kind: PersonFieldKind | 'username'): MatchOp[] {
  switch (kind) {
    case 'choice':
      return ['is', 'one_of', 'at_least', 'same_as_starter', 'same_as_person', 'from_variable'];
    case 'yes_no':
      return ['is_yes', 'is_no', 'same_as_starter', 'same_as_person'];
    case 'number':
      return ['above', 'below', 'between', 'is', 'same_as_starter', 'from_variable'];
    default:
      return ['is', 'one_of', 'same_as_starter', 'same_as_person', 'from_variable'];
  }
}

/** The comparisons a request condition can make on what it reads. */
export function requestOpsFor(kind: PersonFieldKind | 'username' | 'variable'): RequestOp[] {
  switch (kind) {
    case 'choice':
      return ['is', 'one_of', 'at_least'];
    case 'yes_no':
      return ['is_yes', 'is_no'];
    case 'number':
      return ['above', 'below', 'between', 'is'];
    case 'variable':
      return ['is', 'one_of', 'above', 'below', 'between', 'is_yes', 'is_no'];
    default:
      return ['is', 'one_of'];
  }
}

/** A number as typed, with thousands separators allowed: "100,000,000" is 100000000. */
export function parseNumber(text: string | undefined): number | undefined {
  if (text === undefined) return undefined;
  const cleaned = text.replace(/[,_\s]/g, '');
  if (cleaned === '') return undefined;
  const value = Number(cleaned);
  return Number.isFinite(value) ? value : undefined;
}

/** The kind of the field a condition reads; the username is compared as a person. */
export function kindOf(field: string, fields: readonly PersonField[]): PersonFieldKind | 'username' | undefined {
  if (field === MATCH_USERNAME) return 'username';
  return fields.find((candidate) => candidate.key === field)?.kind;
}

/** A first condition for a field: the first comparison it can make, nothing filled in. */
export function conditionFor(field: string, fields: readonly PersonField[]): MatchCondition {
  const kind = kindOf(field, fields) ?? 'text';
  return { field, op: opsFor(kind)[0] };
}

/** A condition moved to another comparison, keeping only what that comparison reads. */
export function withOp(condition: MatchCondition, op: MatchOp): MatchCondition {
  const next: MatchCondition = { field: condition.field, op };
  if (op === 'is' || op === 'at_least') next.value = condition.value ?? condition.values?.[0];
  if (op === 'one_of') next.values = condition.values ?? (condition.value ? [condition.value] : []);
  if (op === 'same_as_starter' && condition.starter_field) next.starter_field = condition.starter_field;
  if (op === 'same_as_person' || op === 'from_variable') next.variable = condition.variable;
  if (op === 'above' || op === 'below' || op === 'between') next.value = condition.value;
  if (op === 'between') next.to = condition.to;
  return next;
}

/** A step's rule, read from its settings, or undefined when it has none. */
export function peopleMatchOf(value: unknown): PeopleMatch | undefined {
  const parsed = typeof value === 'string' ? safeParse(value) : value;
  if (!parsed || typeof parsed !== 'object') return undefined;
  const where = (parsed as { where?: unknown }).where;
  return { ...(parsed as PeopleMatch), where: Array.isArray(where) ? (where as MatchCondition[]) : [] };
}

function safeParse(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return undefined;
  }
}

/** What is wrong with one condition before it is deployed, or null. */
export function conditionProblem(condition: MatchCondition, fields: readonly PersonField[]): string | null {
  const kind = kindOf(condition.field, fields);
  if (!kind) return 'This field is no longer defined on the People page.';
  if (!opsFor(kind).includes(condition.op)) return 'This comparison does not fit the field.';
  if ((condition.op === 'is' || condition.op === 'at_least') && !condition.value?.trim()) return 'Choose a value.';
  if (condition.op === 'one_of' && (condition.values ?? []).length === 0) return 'Choose at least one value.';
  if (condition.op === 'same_as_person' && !VARIABLE_PATTERN.test(condition.variable ?? '')) {
    return 'Name the process value that holds a username.';
  }
  if (condition.op === 'from_variable' && !VARIABLE_PATTERN.test(condition.variable ?? '')) {
    return 'Name the process value to compare with.';
  }
  const range = numberProblem(condition.op, condition.value, condition.to);
  if (range) return range;
  if (condition.levels !== undefined && condition.levels > 1) {
    const key = condition.starter_field || condition.field;
    if (condition.op !== 'same_as_starter' || kindOf(key, fields) !== 'person') {
      return "Levels go up a field that names a person, like Reports to, with \"is the starter's\".";
    }
    if (condition.levels > MAX_MATCH_LEVELS) return `At most ${MAX_MATCH_LEVELS} levels up.`;
  }
  return null;
}

const VARIABLE_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;

/** What is wrong with a number test's values, or null. */
function numberProblem(op: string, value: string | undefined, to: string | undefined): string | null {
  if (op !== 'above' && op !== 'below' && op !== 'between') return null;
  const low = parseNumber(value);
  if (low === undefined) return 'Type a number.';
  if (op !== 'between') return null;
  const high = parseNumber(to);
  if (high === undefined) return 'Type the upper number.';
  if (high < low) return 'The upper number is below the lower one.';
  return null;
}

/** What is wrong with one request condition, or null. */
export function requestProblem(condition: RequestCondition, fields: readonly PersonField[]): string | null {
  if (!!condition.variable === !!condition.starter) return 'Choose a process value or a field of the starter.';
  if (condition.variable && !VARIABLE_PATTERN.test(condition.variable)) return 'A process value name uses letters, digits and underscores.';
  if (condition.starter && condition.starter !== MATCH_USERNAME && !kindOf(condition.starter, fields)) {
    return 'This field is no longer defined on the People page.';
  }
  if ((condition.op === 'is' || condition.op === 'at_least') && !condition.value?.trim()) return 'Choose a value.';
  if (condition.op === 'one_of' && (condition.values ?? []).length === 0) return 'Choose at least one value.';
  return numberProblem(condition.op, condition.value, condition.to);
}

/** The rule in a sentence, for the step's summary. */
export function describeMatch(match: PeopleMatch, fields: readonly PersonField[]): string {
  const labelOf = (key: string) =>
    key === MATCH_USERNAME ? 'username' : fields.find((field) => field.key === key)?.label ?? BUILTIN_LABELS[key] ?? key;
  const parts = match.where.map((condition) => {
    const label = labelOf(condition.field);
    const units = [...(condition.values ?? []), ...(condition.value ? [condition.value] : [])].join(' or ') || '…';
    switch (condition.op) {
      case 'in':
        return `in ${units}`;
      case 'in_or_inside':
        return `in ${units}, or a unit inside`;
      case 'head_of':
        return `head of ${condition.value || '…'}`;
      case 'head_of_starters':
        return condition.value ? `the head of the starter's ${condition.value}` : "the head of the starter's unit";
      case 'is':
        return `${label} is ${condition.value ?? '…'}`;
      case 'one_of':
        return `${label} is one of ${(condition.values ?? []).join(', ') || '…'}`;
      case 'at_least':
        return `${label} is at least ${condition.value ?? '…'}`;
      case 'same_as_starter':
        if (condition.field === MATCH_USERNAME && condition.starter_field === 'reports_to') {
          return (condition.levels ?? 1) > 1 ? `the starter's manager, ${condition.levels} levels up` : "the starter's manager";
        }
        return condition.starter_field && condition.starter_field !== condition.field
          ? `${label} is the starter's ${labelOf(condition.starter_field)}`
          : `${label} is the starter's`;
      case 'same_as_person':
        return `${label} is the same as for the person in ${condition.variable || '…'}`;
      case 'is_yes':
        return `${label} is yes`;
      case 'is_no':
        return `${label} is no`;
      case 'above':
        return `${label} is above ${condition.value ?? '…'}`;
      case 'below':
        return `${label} is below ${condition.value ?? '…'}`;
      case 'between':
        return `${label} is between ${condition.value ?? '…'} and ${condition.to ?? '…'}`;
      case 'from_variable':
        return `${label} is the value of ${condition.variable || '…'}`;
    }
    return label;
  });
  return parts.length === 0 ? 'Everybody active in this project' : parts.join(', and ');
}

/** The names of the details every person has, for a rule's description. */
const BUILTIN_LABELS: Record<string, string> = { title: 'title', reports_to: 'reports to', roles: 'roles' };

/** A rule's conditions on the person in a sentence. */
export function describeWhere(where: readonly MatchCondition[], fields: readonly PersonField[], team?: string): string {
  const people = describeMatch({ where: [...where] }, fields);
  const levelled = where.find((c) => (c.levels ?? 0) > 1);
  const withLevels = levelled ? `${people} (${levelled.levels} levels up)` : people;
  if (where.length === 0) return team ? `Everyone in ${team}` : 'Everybody active in this project';
  return team ? `${withLevels}, in ${team}` : withLevels;
}

/** A rule's conditions on the request in a sentence. */
export function describeWhen(when: readonly RequestCondition[] | undefined, fields: readonly PersonField[]): string {
  if (!when || when.length === 0) return 'Every request';
  const labelOf = (c: RequestCondition) =>
    c.variable ?? `the starter's ${fields.find((field) => field.key === c.starter)?.label ?? c.starter}`;
  return when
    .map((c) => {
      const label = labelOf(c);
      switch (c.op) {
        case 'one_of':
          return `${label} is one of ${(c.values ?? []).join(', ') || '…'}`;
        case 'between':
          return `${label} is between ${c.value ?? '…'} and ${c.to ?? '…'}`;
        case 'is_yes':
        case 'is_no':
          return `${label} ${MATCH_OP_LABELS[c.op]}`;
        default:
          return `${label} ${MATCH_OP_LABELS[c.op]} ${c.value ?? '…'}`;
      }
    })
    .join(', and ');
}

/** Things worth telling the designer about the rules, before anybody runs them. */
export function matchWarnings(match: PeopleMatch): string[] {
  const rules = ruleListOf(match);
  const warnings: string[] = [];
  const pick = match.pick ?? 'first';
  if (pick === 'first') {
    const catchAll = rules.findIndex((rule) => (rule.when ?? []).length === 0 && (rule.where ?? []).length === 0);
    if (catchAll >= 0 && catchAll < rules.length - 1) {
      warnings.push(
        `Rule ${catchAll + 1} is for every request and offers to everyone${match.team ? ' in the team' : ''}, so the rules after it are only tried when it finds nobody.`,
      );
    }
  }
  if (match.escalate_after && (pick === 'all' || rules.length < 2)) {
    warnings.push('Moving a task to the next rule needs "the first rule that finds somebody" and at least two rules.');
  }
  rules.forEach((rule, index) => {
    if ((rule.where ?? []).length === 0 && !match.team) {
      warnings.push(`Rule ${index + 1} names no condition on the person: give it one, or limit the step to a team.`);
    }
  });
  if (!match.fallback_group && rules.length > 1) {
    warnings.push('If no rule finds anybody the task waits for the project\'s operators. Choose a team for that case.');
  }
  return warnings;
}

/** The escalation choices offered, as ISO 8601 durations. */
export const ESCALATION_CHOICES: { value: string; label: string }[] = [
  { value: 'PT1H', label: 'after 1 hour' },
  { value: 'PT4H', label: 'after 4 hours' },
  { value: 'PT8H', label: 'after 8 hours' },
  { value: 'P1D', label: 'after 1 day' },
  { value: 'P2D', label: 'after 2 days' },
  { value: 'P3D', label: 'after 3 days' },
  { value: 'P7D', label: 'after a week' },
];

/** The rule a step starts with: no conditions yet, the defaults the engine applies. */
export function newPeopleMatch(fields: readonly PersonField[]): PeopleMatch {
  return {
    where: fields.length > 0 ? [conditionFor(fields[0].key, fields)] : [],
    starter_details: 'at_start',
    include_starter: false,
    exclude_deciders: false,
  };
}

/** The node setting for a rule, under the name the engine reads. */
export function peopleMatchUpdate(match: PeopleMatch | undefined): Record<string, unknown> {
  return { [PEOPLE_MATCH_PROPERTY]: match };
}

/** The values that differ from what the person has, with emptied ones as empty strings. */
export function changedValues(before: Record<string, string>, after: Record<string, string>): Record<string, string> {
  const changed: Record<string, string> = {};
  for (const [key, value] of Object.entries(after)) {
    if ((before[key] ?? '') !== value.trim()) changed[key] = value.trim();
  }
  return changed;
}

/** Who a match offered a task to, in one sentence. */
export function outcomeHeadline(outcome: MatchOutcome): string {
  const found = outcome.usernames ?? [];
  if (found.length > 0) return `Offered to ${found.join(', ')}`;
  return outcome.fallback_group
    ? `Nobody matched, so ${outcome.fallback_group} gets it`
    : 'Nobody matched, so the operators get it';
}
