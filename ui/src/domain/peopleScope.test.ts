import { describe, expect, test } from 'bun:test';

import { scopeSummary, type PeopleScope } from './peopleScope';

const names: Record<string, string> = { fin: 'Finance', ap: 'Accounts Payable', s: 'Sales', hr: 'HR' };
const nameOf = (id: string) => names[id];

describe('scopeSummary', () => {
  test('everyone', () => {
    expect(scopeSummary({ mode: 'everyone', groups: [], people: [] }, nameOf)).toBe('everyone in the organization');
  });

  test('units, with the people picked by name', () => {
    const scope: PeopleScope = { mode: 'groups', groups: ['fin'], people: ['p1'] };
    expect(scopeSummary(scope, nameOf)).toBe('people in Finance, and the units inside them, plus 1 person picked by name');
  });

  test('more than three units fold into a count', () => {
    const scope: PeopleScope = { mode: 'groups', groups: ['fin', 'ap', 's', 'hr'], people: [] };
    expect(scopeSummary(scope, nameOf)).toBe('people in Finance, Accounts Payable, Sales and 1 more, and the units inside them');
  });

  test('a unit that no longer exists is left out', () => {
    expect(scopeSummary({ mode: 'groups', groups: ['gone'], people: [] }, nameOf)).toBe('no units yet');
  });

  test('picked by name', () => {
    expect(scopeSummary({ mode: 'picked', groups: ['fin'], people: ['a', 'b'] }, nameOf)).toBe('2 people picked by name');
  });
});
