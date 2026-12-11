import { describe, expect, it } from 'bun:test';

import { decisionOptions, decisionToOpen, decisionVersionOptions, newDecisionKey } from './decisionPicker';

describe('decisionOptions', () => {
  it('offers each key once, named as the decision is', () => {
    expect(
      decisionOptions(
        [
          { key: 'band', name: 'Credit band' },
          { key: 'band', name: 'Credit band' },
          { key: 'risk', name: '' },
        ],
        '',
      ),
    ).toEqual([
      { value: 'band', label: 'Credit band' },
      { value: 'risk', label: 'risk' },
    ]);
  });

  it('keeps the key a step already names, even when no decision has it', () => {
    expect(decisionOptions([{ key: 'band', name: 'Credit band' }], 'retired')).toEqual([
      { value: 'band', label: 'Credit band' },
      { value: 'retired', label: 'retired' },
    ]);
  });
});

describe('newDecisionKey', () => {
  it('makes the key from the name as the creation wizard does', () => {
    expect(newDecisionKey('Approval limit', [])).toBe('approval_limit');
  });

  it('never names a decision the project already has', () => {
    expect(newDecisionKey('Approval limit', ['approval_limit', 'approval_limit_2'])).toBe('approval_limit_3');
  });

  it('still makes a key from a name with no letters, or one starting with a digit', () => {
    expect(newDecisionKey('  ?? ', [])).toBe('decision');
    expect(newDecisionKey('2026 rates', [])).toBe('decision_2026_rates');
  });
});

describe('decisionVersionOptions', () => {
  const versions = [
    { id: 'a1', version: 1, live: false },
    { id: 'a3', version: 3, live: false },
    { id: 'a2', version: 2, live: true },
  ];

  it('puts the live version first, then each stored one newest first', () => {
    expect(decisionVersionOptions(versions, 0).map((o) => o.label)).toEqual([
      'Live version (follows changes)',
      'Only version 3',
      'Only version 2 (live now)',
      'Only version 1',
    ]);
  });

  it('keeps a pinned version offered that is no longer stored', () => {
    expect(decisionVersionOptions([], 4).map((o) => o.value)).toEqual(['0', '4']);
  });
});

describe('decisionToOpen', () => {
  const summaries = [{ id: 'band-live', key: 'band', name: 'Credit band' }];
  const versions = [
    { id: 'band-1', version: 1, live: false },
    { id: 'band-2', version: 2, live: true },
  ];

  it('opens the version a step is pinned to', () => {
    expect(decisionToOpen('band', 1, summaries, versions)).toEqual({ id: 'band-1' });
  });

  it('opens the live version for a step that follows it', () => {
    expect(decisionToOpen('band', 0, summaries, versions)).toEqual({ id: 'band-live' });
  });

  it('opens a new decision with the key of one not saved yet', () => {
    expect(decisionToOpen('limit', 0, summaries, [])).toEqual({ name: 'limit', key: 'limit' });
  });
});
