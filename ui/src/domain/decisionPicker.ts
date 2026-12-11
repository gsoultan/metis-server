/**
 * The decisions a process step can ask, as a picker offers them.
 *
 * Once per key. A step names a decision by its key and a version separately;
 * the picker was filled from a page of the decision list, which has a row per
 * version, so a decision saved twice was offered twice — which Mantine's
 * Select refuses outright, taking the property panel down with it.
 */
export interface PickerOption {
  value: string;
  label: string;
}

/**
 * One option per key, named as the decision is. A key the step already names
 * stays an option even when no decision has it any more, so the step shows
 * what it is configured to do rather than an empty box.
 */
export function decisionOptions(decisions: { key: string; name?: string }[], chosen: string): PickerOption[] {
  const byKey = new Map<string, PickerOption>();
  for (const decision of decisions) {
    if (!byKey.has(decision.key)) byKey.set(decision.key, { value: decision.key, label: decision.name || decision.key });
  }
  if (chosen && !byKey.has(chosen)) byKey.set(chosen, { value: chosen, label: chosen });
  return [...byKey.values()];
}

/**
 * The picker's own entry for making a decision that does not exist yet. Not a
 * key: keys are lowercase letters, digits and underscores, so this cannot be
 * one.
 */
export const NEW_DECISION = '+new';

/**
 * A key for a new decision named `name`, made the way the creation wizard
 * makes one, and moved off any key the project already has: a step that named
 * an existing key would quietly ask that decision instead.
 */
export function newDecisionKey(name: string, taken: Iterable<string>): string {
  let base = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (base === '') base = 'decision';
  if (/^[0-9]/.test(base)) base = `decision_${base}`;
  const used = new Set(taken);
  if (!used.has(base)) return base;
  let n = 2;
  while (used.has(`${base}_${n}`)) n += 1;
  return `${base}_${n}`;
}

/** As much of a stored version as the version picker needs. */
export interface PickerVersion {
  id: string;
  version: number;
  live: boolean;
}

/**
 * Which versions a step can read. "0" is the engine's "whatever is live when
 * the step runs", and comes first because it is the one to use: a pinned
 * version stops following the decision when it changes. A version the step is
 * pinned to stays offered even when it is not stored any more.
 */
export function decisionVersionOptions(versions: PickerVersion[], pinned: number): PickerOption[] {
  const options: PickerOption[] = [{ value: '0', label: 'Live version (follows changes)' }];
  const sorted = [...versions].sort((a, b) => b.version - a.version);
  for (const entry of sorted) {
    options.push({ value: String(entry.version), label: `Only version ${entry.version}${entry.live ? ' (live now)' : ''}` });
  }
  if (pinned > 0 && !sorted.some((entry) => entry.version === pinned)) {
    options.push({ value: String(pinned), label: `Only version ${pinned}` });
  }
  return options;
}

/** Where the decision editor opens: a stored decision by id, or a new one with its name and key filled in. */
export type DecisionToOpen = { id: string } | { name: string; key: string };

/**
 * What "Open decision" opens for a step naming `key` at `pinned`: the pinned
 * version when it is stored, otherwise the version the list holds for the key
 * (its live one), otherwise — the key is not saved yet — a new decision with
 * that key, so finishing it there makes the step's decision exist.
 */
export function decisionToOpen(
  key: string,
  pinned: number,
  summaries: { id: string; key: string; name?: string }[],
  versions: PickerVersion[],
): DecisionToOpen {
  const exact = pinned > 0 ? versions.find((entry) => entry.version === pinned) : undefined;
  if (exact) return { id: exact.id };
  const summary = summaries.find((entry) => entry.key === key);
  if (summary) return { id: summary.id };
  return { name: key, key };
}
