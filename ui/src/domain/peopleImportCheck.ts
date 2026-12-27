/**
 * Checking a directory before it is imported.
 *
 * The server reads the source, matches every row against the people already in
 * the project and says what importing would do, writing nothing. What follows
 * is how that answer is presented: which of a source's fields feed which of
 * Metis's, what each outcome means, and what to hand back to whoever owns the
 * source when rows were refused.
 */

/** The fields Metis imports, in the order a person reads them. */
export const IMPORT_FIELDS = ['external_id', 'username', 'display_name', 'email', 'groups', 'active'] as const;
export type ImportField = (typeof IMPORT_FIELDS)[number];

export const IMPORT_FIELD_LABELS: Record<ImportField, { label: string; hint: string; required?: boolean }> = {
  external_id: {
    label: 'External ID',
    hint: "The person's id in your application. Matched first, so a renamed login stays the same person.",
  },
  username: { label: 'Username', hint: 'What processes assign work to and people sign in with.', required: true },
  display_name: { label: 'Display name', hint: 'The name shown in task lists.' },
  email: { label: 'Email', hint: 'Where task notifications go.' },
  groups: {
    label: 'Teams',
    hint: 'One or more teams. Separate several with a semicolon, like finance;approvers. Missing teams are created.',
  },
  active: { label: 'Active', hint: 'true or false. Inactive people receive no new work.' },
};

/**
 * Whether a teams value reads as several teams split by commas.
 *
 * The engine splits a teams cell on semicolons only, because a comma inside a
 * CSV cell needs quoting that spreadsheets apply unevenly. So "finance, sales"
 * is one team with a comma in its name, which is never what was meant.
 */
export function teamsLookCommaSeparated(value: string | undefined): boolean {
  if (!value || value.includes(';')) return false;
  return value.split(',').filter((part) => part.trim() !== '').length > 1;
}

/** A comma-separated teams value written the way the engine reads several teams. */
export function teamsWithSemicolons(value: string): string {
  return value
    .split(',')
    .map((part) => part.trim())
    .filter((part) => part !== '')
    .join(';');
}

/**
 * Which source field feeds each Metis field. A field left out is not imported.
 *
 * A person field the project defines, a department say, is a target too,
 * under `field.` and its key.
 */
export type FieldMapping = Partial<Record<ImportField, string>> & { [target: `field.${string}`]: string | undefined };

/** The person-field targets a mapping names, with the source field each reads. */
export function personFieldTargets(mapping: FieldMapping): [`field.${string}`, string][] {
  return Object.entries(mapping)
    .filter((entry): entry is [`field.${string}`, string] => entry[0].startsWith('field.') && !!entry[1]?.trim())
    .map(([target, source]) => [target, source.trim()]);
}

/** A name as it is compared when guessing: lowercase, letters and digits only. */
function comparable(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Names a source commonly uses for each field, most likely first.
 *
 * Only a first guess for the person to confirm: every guess is shown as a
 * choice they can change, and nothing is imported until they have seen it.
 */
const FIELD_GUESSES: Record<ImportField, string[]> = {
  external_id: ['external_id', 'id', 'user_id', 'userid', 'employee_id', 'employee_number', 'staff_id', 'uid'],
  username: ['username', 'login', 'user_name', 'user', 'handle', 'account', 'sam_account_name'],
  display_name: ['display_name', 'full_name', 'fullname', 'name', 'profile.full_name', 'profile.name'],
  email: ['email', 'work_email', 'mail', 'email_address', 'profile.email'],
  groups: ['groups', 'teams', 'team', 'departments', 'department', 'roles'],
  active: ['active', 'is_active', 'enabled', 'is_current', 'status'],
};

/**
 * A first mapping for the fields a source returned.
 *
 * One source field feeds at most one Metis field, so `id` guessed as the
 * external ID is not also offered as the username.
 */
export function guessMapping(
  fields: readonly string[],
  personFields: readonly { key: string; label: string }[] = [],
): FieldMapping {
  const available = new Map(fields.map((field) => [field.toLowerCase(), field]));
  const taken = new Set<string>();
  const mapping: FieldMapping = {};
  // A person field is guessed first, from a source field with its key or its
  // name, so a project that keeps a department reads "Department" into it
  // rather than taking it for the teams.
  for (const field of personFields) {
    const wanted = new Set([comparable(field.key), comparable(field.label), comparable(`field.${field.key}`)]);
    const hit = fields.find((name) => wanted.has(comparable(name)) && !taken.has(name.toLowerCase()));
    if (hit) {
      mapping[`field.${field.key}`] = hit;
      taken.add(hit.toLowerCase());
    }
  }
  for (const target of IMPORT_FIELDS) {
    const hit = FIELD_GUESSES[target].find((name) => available.has(name) && !taken.has(name));
    if (hit) {
      mapping[target] = available.get(hit);
      taken.add(hit);
    }
  }
  return mapping;
}

/**
 * The mapping as the API takes it.
 *
 * A field mapped to its own name is left out: the server reads Metis's names
 * when nothing is mapped, and a shorter mapping is easier to read in a saved
 * directory's settings.
 */
export function mappingForRequest(mapping: FieldMapping): Record<string, string> {
  const out: Record<string, string> = {};
  for (const target of IMPORT_FIELDS) {
    const source = mapping[target]?.trim();
    if (source && source.toLowerCase() !== target) out[target] = source;
  }
  // A person field is imported only when the mapping names it, whatever the
  // source calls it, so it is always sent.
  for (const [target, source] of personFieldTargets(mapping)) out[target] = source;
  return out;
}

/** Whether the mapping names a username, the one field every row needs. */
export function mappingIsComplete(mapping: FieldMapping): boolean {
  return (mapping.username?.trim() ?? '') !== '';
}

/** What importing a row would do. */
export const OUTCOMES = ['new', 'update', 'linked', 'renamed', 'shared', 'confirm', 'unchanged', 'conflict', 'invalid'] as const;
export type Outcome = (typeof OUTCOMES)[number];

export const OUTCOME_LABELS: Record<Outcome, { label: string; colour: string; hint: string }> = {
  new: { label: 'New', colour: 'teal', hint: 'Added as a new person.' },
  update: { label: 'Update', colour: 'blue', hint: 'An existing person whose name, email, teams or status change.' },
  linked: {
    label: 'Linked',
    colour: 'indigo',
    hint: 'An existing person found by username, who now gets this external ID.',
  },
  renamed: {
    label: 'Renamed',
    colour: 'violet',
    hint: 'Found by external ID under a different username. Their username changes.',
  },
  shared: {
    label: 'Shared',
    colour: 'cyan',
    hint: 'Somebody another organization shares with yours, found by your ID or email for them, or because you confirmed it. Added to this project and its teams; their name stays as their organization has it.',
  },
  confirm: {
    label: 'Confirm',
    colour: 'orange',
    hint: 'May be somebody another organization shares with yours: the same username or email. Left out until you say whether it is them.',
  },
  unchanged: { label: 'No change', colour: 'gray', hint: 'Already up to date.' },
  conflict: {
    label: 'Conflict',
    colour: 'orange',
    hint: 'Refused: the username already belongs to somebody with another external ID.',
  },
  invalid: { label: 'Invalid', colour: 'red', hint: 'Refused: the row is missing something or repeats another row.' },
};

/** Outcomes that are refused, which nothing about the import will fix. */
export function isRefused(outcome: string): boolean {
  return outcome === 'conflict' || outcome === 'invalid';
}

/** One row, as the check reports it. */
export interface CheckedRow {
  line: number;
  outcome: Outcome;
  username?: string;
  external_id?: string;
  display_name?: string;
  email?: string;
  /** What changes, or why the row is refused. */
  detail?: string;
  /** For a rename: the open tasks that name the old username. */
  open_tasks?: number;
  /** For a row to confirm: the shared person it may be. */
  candidate?: SharedCandidate;
  /** Every line that named the person, when the source lists them once per position. */
  lines?: number[];
  /** Where the rows place the person, the main position first. */
  positions?: CheckedPosition[];
}

/** One position a checked person's rows give them. */
export interface CheckedPosition {
  unit: string;
  title?: string;
  reports_to?: string;
  main?: boolean;
}

/** The source lines a checked person came from, as the table shows them. */
export function linesOf(row: CheckedRow): string {
  return (row.lines?.length ? row.lines : [row.line]).join(', ');
}

/** One position in words: "Payables, Director, reports to bo". */
export function positionText(position: CheckedPosition): string {
  return [position.unit, position.title, position.reports_to && `reports to ${position.reports_to}`].filter(Boolean).join(', ');
}

/** Somebody another organization shares with yours, whom a row may be. */
export interface SharedCandidate {
  id: string;
  username: string;
  display_name?: string;
  /** Their address at their home organization. */
  email?: string;
  from: { id: string; name: string };
  /** What the row has in common with them: username, email, or both. */
  hint: string;
  /** The row cannot be somebody else: tasks name people by username. */
  same_username?: boolean;
}

/**
 * An answer to "is this one of the people shared with you?" for one row.
 *
 * Kept by the row's username as the source gives it, which is how the server
 * finds the row again when the same source is read for the import.
 */
export interface SharedDecision {
  /** The row as the check showed it, to show again when the answer changes. */
  row: CheckedRow;
  candidate: SharedCandidate;
  same: boolean;
}

export type SharedDecisions = Record<string, SharedDecision>;

/** The key a row's answer is kept under. */
export function decisionKey(username: string | undefined): string {
  return (username ?? '').trim().toLowerCase();
}

/** The answers as the API takes them. */
export function confirmationsFor(decisions: SharedDecisions): { username: string; person_id: string; same: boolean }[] {
  return Object.values(decisions).map((d) => ({ username: d.row.username ?? '', person_id: d.candidate.id, same: d.same }));
}

/** The rows still waiting for an answer, in source order. */
export function rowsToConfirm(check: ImportCheck): CheckedRow[] {
  return check.rows.filter((row) => row.outcome === 'confirm' && row.candidate);
}

/** What the server found in a source, without writing anything. */
export interface ImportCheck {
  read: number;
  counts: Partial<Record<Outcome, number>>;
  /** Every field name the source returned, for the mapping step. */
  fields: string[];
  /** The first row's values by source field, for the mapping step. */
  sample?: Record<string, string>;
  rows: CheckedRow[];
  /** Whether the rows were cut; the counts still cover every row. */
  truncated?: boolean;
}

export function countOf(check: ImportCheck, outcome: Outcome): number {
  return check.counts[outcome] ?? 0;
}

/**
 * How many rows would be written: everything not refused, not already up to
 * date and not waiting for somebody to confirm it.
 */
export function writableCount(check: ImportCheck): number {
  return OUTCOMES.filter((outcome) => !isRefused(outcome) && outcome !== 'unchanged' && outcome !== 'confirm').reduce(
    (total, outcome) => total + countOf(check, outcome),
    0,
  );
}

export function refusedCount(check: ImportCheck): number {
  return countOf(check, 'conflict') + countOf(check, 'invalid');
}

/** The open tasks renames would carry, which needs the person's say-so. */
export function openTasksOnRenames(check: ImportCheck): number {
  return check.rows
    .filter((row) => row.outcome === 'renamed')
    .reduce((total, row) => total + (row.open_tasks ?? 0), 0);
}

/** The rows shown for a filter and a search, in source order. */
export function visibleRows(rows: readonly CheckedRow[], filter: Outcome | 'all' | 'refused', search: string): CheckedRow[] {
  const needle = search.trim().toLowerCase();
  return rows.filter((row) => {
    if (filter === 'refused' ? !isRefused(row.outcome) : filter !== 'all' && row.outcome !== filter) return false;
    if (needle === '') return true;
    return [row.username, row.external_id, row.display_name, row.email].some((value) =>
      (value ?? '').toLowerCase().includes(needle),
    );
  });
}

/**
 * The refused rows as a CSV, for whoever owns the source.
 *
 * Each value is quoted, and one starting with a formula character is prefixed
 * so a spreadsheet shows it rather than running it: the values come from the
 * source, which is not ours.
 */
export function refusedRowsCsv(rows: readonly CheckedRow[]): string {
  const header = ['line', 'outcome', 'username', 'external_id', 'reason'];
  const lines = rows
    .filter((row) => isRefused(row.outcome))
    .map((row) => [String(row.line), row.outcome, row.username ?? '', row.external_id ?? '', row.detail ?? '']);
  return [header, ...lines].map((cells) => cells.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

/** Renames that are skipped unless their open tasks are moved with them. */
export function renamesHoldingTasks(check: ImportCheck): number {
  return check.rows.filter((row) => row.outcome === 'renamed' && (row.open_tasks ?? 0) > 0).length;
}

/**
 * Whether every mapped field already has Metis's own name.
 *
 * An engine older than this page reads columns by Metis's names and ignores a
 * mapping, so only such a source can be imported there without a check.
 */
export function usesMetisNames(mapping: FieldMapping): boolean {
  return Object.keys(mappingForRequest(mapping)).length === 0;
}
