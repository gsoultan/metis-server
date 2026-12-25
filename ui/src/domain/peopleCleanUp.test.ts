import { describe, expect, test } from 'bun:test';

import { batches, describeUse, describeUses, mergeCleanUps, splitByUse } from './peopleCleanUp';

describe('people clean-up', () => {
  test('splits people by whether anything needs them, alphabetically', () => {
    const { free, needed } = splitByUse([
      { id: '1', username: 'cy', active: true, uses: [] },
      { id: '2', username: 'ann', active: true, uses: [{ kind: 'open_task', count: 2 }] },
      { id: '3', username: 'bob', active: false, uses: [] },
    ]);
    expect(free.map((p) => p.username)).toEqual(['bob', 'cy']);
    expect(needed.map((p) => p.username)).toEqual(['ann']);
  });

  test('says what needs somebody in plain words', () => {
    expect(describeUse({ kind: 'open_task', count: 1 })).toBe('1 open task');
    expect(describeUse({ kind: 'run', count: 3 })).toBe('3 requests they started, still running');
    expect(describeUse({ kind: 'model', name: 'purchase' })).toBe('named in process purchase');
    expect(describeUse({ kind: 'decision', name: 'approver' })).toBe('named in decision approver');
    expect(describeUse({ kind: 'person', name: 'fay' })).toBe('fay reports to them');
    expect(describeUses([{ kind: 'open_task', count: 2 }, { kind: 'person', name: 'fay' }])).toBe('2 open tasks · fay reports to them');
  });

  test('sends at most a batch at a time', () => {
    expect(batches([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(batches([], 2)).toEqual([]);
  });

  test('adds results together', () => {
    expect(mergeCleanUps({ removed: ['a'] }, { removed: ['b'], kept: [{ id: 'x', why: 'still needed' }] })).toEqual({
      removed: ['a', 'b'],
      kept: [{ id: 'x', why: 'still needed' }],
    });
  });
});
