import { describe, expect, it } from 'bun:test';

import type { DecisionShape } from './dataFlow';
import { choiceDrift, columnsReading, decisionColumns, offersExactly, optionsFromValues, readableValue } from './formFieldChoices';

const decisions: Record<string, DecisionShape> = {
  chain: {
    name: 'Approval chain',
    inputs: ['department', 'grade'],
    outputs: [],
    choices: [
      { name: 'department', label: 'Department', values: ['finance', 'operations', 'hr'] },
      { name: 'grade', label: 'Grade', values: ['staff', 'spv'] },
    ],
  },
  untitled: { inputs: ['department'], outputs: [], choices: [{ name: 'department', label: 'Dept', values: ['it'] }] },
  older: { inputs: ['x'], outputs: [] },
};

describe('choices a form field can take from a decision table', () => {
  it('lists every column with values, named by its table', () => {
    expect(decisionColumns(decisions).map((column) => `${column.decisionName}/${column.name}`)).toEqual([
      'Approval chain/department',
      'Approval chain/grade',
      'untitled/department',
    ]);
  });

  it('finds the columns that read the value a field fills, by its name', () => {
    expect(columnsReading('department', decisions).map((column) => column.decisionKey)).toEqual(['chain', 'untitled']);
    expect(columnsReading(' grade ', decisions)).toHaveLength(1);
    expect(columnsReading('', decisions)).toEqual([]);
    expect(columnsReading('amount', decisions)).toEqual([]);
  });

  it('reads a value the way a person would', () => {
    expect(readableValue('finance')).toBe('Finance');
    expect(readableValue('spv-finance_jakarta')).toBe('Spv finance jakarta');
    expect(readableValue('')).toBe('');
  });

  it("makes choices in the table's order and keeps labels already written", () => {
    expect(optionsFromValues(['finance', 'hr'], [{ value: 'hr', label: 'HR (no rule)' }, { value: 'old', label: 'Old' }])).toEqual([
      { value: 'finance', label: 'Finance' },
      { value: 'hr', label: 'HR (no rule)' },
    ]);
  });

  it('says whether a dropdown offers what the table tests for', () => {
    const options = [{ value: 'hr', label: 'HR' }, { value: 'finance', label: 'Finance' }];
    expect(offersExactly(options, ['finance', 'hr'])).toBe(true);
    expect(offersExactly(options, ['finance', 'hr', 'it'])).toBe(false);
    expect(offersExactly(undefined, [])).toBe(true);
    expect(choiceDrift(options, ['finance', 'it'])).toEqual({ missing: ['it'], unknown: ['hr'] });
  });
});
