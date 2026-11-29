import { describe, expect, it } from 'bun:test';

import { keptOutputs, outputMappingOf, withInputSource } from './stepMappings';

describe('giving a decision input its source', () => {
  it('stores it as the engine reads it: the table input, then where it comes from', () => {
    expect(withInputSource({}, ['amount'], [], 'amount', 'order.total')).toEqual({ amount: 'order.total' });
  });

  it('keeps sending the inputs a same-named value fills', () => {
    const next = withInputSource({}, ['amount', 'role', 'region'], ['role', 'total'], 'amount', 'total');
    expect(next).toEqual({ amount: 'total', role: 'role' });
  });

  it('stores nothing when every input comes from the value of its own name', () => {
    expect(withInputSource({}, ['amount', 'role'], ['amount', 'role'], 'amount', 'amount')).toEqual({});
  });

  it('removes an input whose source is cleared', () => {
    expect(withInputSource({ amount: 'total', role: 'role' }, ['amount', 'role'], ['role'], 'amount', '')).toEqual({});
  });
});

describe('what a step keeps of its answer', () => {
  it('is everything under its own name when nothing is mapped', () => {
    expect(keptOutputs({}, ['level', 'approver'])).toEqual([
      { output: 'level', keptAs: 'level' },
      { output: 'approver', keptAs: 'approver' },
    ]);
  });

  it('reads a mapping as kept name ← output', () => {
    expect(keptOutputs({ approvalLevel: 'level' }, ['level', 'approver'])).toEqual([
      { output: 'level', keptAs: 'approvalLevel' },
      { output: 'approver', keptAs: '' },
    ]);
  });

  it('stores no mapping when every output keeps its name', () => {
    expect(outputMappingOf([{ output: 'level', keptAs: 'level' }])).toEqual({});
  });

  it('stores kept name → output for a rename, and leaves out what is not kept', () => {
    expect(outputMappingOf([
      { output: 'level', keptAs: 'approvalLevel' },
      { output: 'approver', keptAs: '' },
    ])).toEqual({ approvalLevel: 'level' });
  });
});
