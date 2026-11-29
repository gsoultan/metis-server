import type { ApiDecision } from '../services/types';
import type { DecisionShape } from './dataFlow';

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
 * What a decision table takes and answers with, read from its definition.
 *
 * The values of each result column are the plain values its rules give it, in
 * the order the rules list them. A cell that computes its answer contributes
 * none: what it will be is not known until it runs.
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
  return {
    inputs: (decision.inputs ?? []).map((input) => input.expression).filter((name) => /^[A-Za-z_]\w*$/.test(name)),
    outputs: outputs.filter((output) => output.name !== ''),
  };
}
