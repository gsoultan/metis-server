import type { ApiDecision } from '../services/types';
import type { DecisionInputChoice, DecisionShape } from './dataFlow';

/** A cell that is a plain value and not an expression: text, a number, yes or no. */
function plainValue(cell: unknown): string | null {
  if (typeof cell === 'number' || typeof cell === 'boolean') return String(cell);
  if (typeof cell !== 'string') return null;
  const text = cell.trim();
  if (text === '' || text === '-') return null;
  const quoted = /^"([^"]*)"$/.exec(text);
  if (quoted) return quoted[1];
  // A bare word is what a result cell holds for a piece of text. Anything with
  // an operator or a call in it is worked out when the table runs.
  return /^[\w .:@/-]+$/.test(text) ? text : null;
}

/**
 * The pieces of text a condition cell tests for: `"finance"`, each of
 * `"staff","spv"`, and what `not("manager")` excludes, since that is a value
 * the column is expected to hold too. A comparison, a range or any other
 * expression gives none: it is not a list of values somebody picks from.
 */
function testedTexts(cell: unknown): string[] {
  if (typeof cell !== 'string') return [];
  let text = cell.trim();
  const negated = /^not\((.*)\)$/.exec(text);
  if (negated) text = negated[1].trim();
  if (text === '' || text === '-') return [];
  const parts = text.split(',').map((part) => part.trim());
  const values: string[] = [];
  for (const part of parts) {
    const quoted = /^"([^"]*)"$/.exec(part);
    if (!quoted) return [];
    if (quoted[1] !== '') values.push(quoted[1]);
  }
  return values;
}

/**
 * What a decision table takes and answers with, read from its definition.
 *
 * The values of each result column are the plain values its rules give it, in
 * the order the rules list them. A cell that computes its answer contributes
 * none: what it will be is not known until it runs.
 *
 * The choices of each condition column are the pieces of text its rules test
 * for, in the order the rules list them, so a form field that fills the column
 * can offer exactly what the table knows how to route.
 */
export function shapeOfDecision(decision: ApiDecision): DecisionShape {
  const outputs = (decision.outputs ?? []).map((output, column) => {
    const values: string[] = [];
    for (const rule of decision.rules ?? []) {
      const value = plainValue(rule.outputs?.[column]);
      if (value !== null && !values.includes(value)) values.push(value);
    }
    return { name: output.name, values };
  });
  const choices: DecisionInputChoice[] = [];
  (decision.inputs ?? []).forEach((input, column) => {
    const name = input.expression.trim();
    if (!/^[A-Za-z_]\w*$/.test(name)) return;
    const values: string[] = [];
    for (const rule of decision.rules ?? []) {
      for (const value of testedTexts(rule.inputs?.[column])) {
        if (!values.includes(value)) values.push(value);
      }
    }
    if (values.length > 0) choices.push({ name, label: input.label || name, values });
  });
  return {
    name: decision.name,
    inputs: (decision.inputs ?? []).map((input) => input.expression).filter((name) => /^[A-Za-z_]\w*$/.test(name)),
    outputs: outputs.filter((output) => output.name !== ''),
    choices,
  };
}
