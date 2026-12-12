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

export const PERSON_FIELD_KINDS = ['text', 'choice', 'yes_no', 'person'] as const;
export type PersonFieldKind = (typeof PERSON_FIELD_KINDS)[number];

export const PERSON_FIELD_KIND_LABELS: Record<PersonFieldKind, { label: string; hint: string }> = {
  text: { label: 'Text', hint: 'Any short value, like a location.' },
  choice: {
    label: 'Choice',
    hint: 'One of a list you manage, like a grade or a unit. The order is used by "at least".',
  },
  yes_no: { label: 'Yes or no', hint: 'Like "is a team head".' },
  person: { label: 'Person', hint: "Another person's username, like who they report to." },
};

/** One fact a project keeps about its people, as the API returns it. */
export interface PersonField {
  id?: string;
  key: string;
  label: string;
  kind: PersonFieldKind;
  /** What a choice field allows, in order. */
  options?: string[];
  position?: number;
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

export const MATCH_OPS = ['is', 'one_of', 'at_least', 'same_as_starter', 'same_as_person', 'is_yes', 'is_no'] as const;
export type MatchOp = (typeof MATCH_OPS)[number];

export const MATCH_OP_LABELS: Record<MatchOp, string> = {
  is: 'is',
  one_of: 'is one of',
  at_least: 'is at least',
  same_as_starter: "is the starter's",
  same_as_person: 'is the same as for the person in',
  is_yes: 'is yes',
  is_no: 'is no',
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
  /** For same_as_person: the run variable that names a person, whose value is compared. */
  variable?: string;
}

/** A step's rule for who should get it. */
export interface PeopleMatch {
  where: MatchCondition[];
  include_starter?: boolean;
  exclude_deciders?: boolean;
  fallback_group?: string;
  starter_details?: StarterDetails;
}

/** The most conditions one rule may hold, as the engine allows. */
export const MAX_MATCH_CONDITIONS = 10;

/** The comparisons a field of a kind can make, in the order they are offered. */
export function opsFor(kind: PersonFieldKind | 'username'): MatchOp[] {
  switch (kind) {
    case 'choice':
      return ['is', 'one_of', 'at_least', 'same_as_starter', 'same_as_person'];
    case 'yes_no':
      return ['is_yes', 'is_no', 'same_as_starter', 'same_as_person'];
    default:
      return ['is', 'one_of', 'same_as_starter', 'same_as_person'];
  }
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
  if (op === 'same_as_person') next.variable = condition.variable;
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
  if (condition.op === 'same_as_person' && !/^[A-Za-z_][A-Za-z0-9_]*$/.test(condition.variable ?? '')) {
    return 'Name the process value that holds a username.';
  }
  return null;
}

/** The rule in a sentence, for the step's summary. */
export function describeMatch(match: PeopleMatch, fields: readonly PersonField[]): string {
  const labelOf = (key: string) =>
    key === MATCH_USERNAME ? 'username' : fields.find((field) => field.key === key)?.label ?? key;
  const parts = match.where.map((condition) => {
    const label = labelOf(condition.field);
    switch (condition.op) {
      case 'is':
        return `${label} is ${condition.value ?? '…'}`;
      case 'one_of':
        return `${label} is one of ${(condition.values ?? []).join(', ') || '…'}`;
      case 'at_least':
        return `${label} is at least ${condition.value ?? '…'}`;
      case 'same_as_starter':
        return condition.starter_field && condition.starter_field !== condition.field
          ? `${label} is the starter's ${labelOf(condition.starter_field)}`
          : `${label} is the starter's`;
      case 'same_as_person':
        return `${label} is the same as for the person in ${condition.variable || '…'}`;
      case 'is_yes':
        return `${label} is yes`;
      case 'is_no':
        return `${label} is no`;
    }
    return label;
  });
  return parts.length === 0 ? 'Everybody active in this project' : parts.join(', and ');
}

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
