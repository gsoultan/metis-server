import { describe, expect, it } from 'bun:test';

import type { BPMNNodeData } from '../types/bpmn';
import { filterKindOf, filterProblem, savedAs, unitFilter, whoOf, whoUpdate, withBuiltinFields } from './whoDoesThis';

const step = (settings: Record<string, unknown>) => ({ label: 'Approve', nodeType: 'userTask', ...settings }) as BPMNNodeData;

describe('who does a step, as filters', () => {
  it('reads the assignee as one person given it straight away', () => {
    expect(whoOf(step({ assignee: 'dana' }), true)).toMatchObject({
      filters: [{ field: 'username', op: 'one_of', values: ['dana'] }],
      direct: true,
    });
  });

  it('saves a plain list of units as candidate groups, standard BPMN', () => {
    expect(whoUpdate([{ field: 'group', op: 'in', values: ['Finance'] }], false, undefined, true)).toEqual({
      assignee: '',
      candidateUsers: [],
      candidateGroups: ['Finance'],
      people_match: undefined,
    });
  });

  it('saves anything else as a rule', () => {
    const update = whoUpdate([{ field: 'roles', op: 'one_of', values: ['Approver'] }], false, undefined, true);
    expect(update.people_match).toMatchObject({ where: [{ field: 'roles', op: 'one_of', values: ['Approver'] }] });
  });

  it('tells a Person, a Unit and a detail apart', () => {
    expect(filterKindOf({ field: 'group_role', op: 'head_of_starters' })).toBe('person');
    expect(filterKindOf({ field: 'group_role', op: 'head_of', value: 'Finance' })).toBe('unit');
    expect(filterKindOf({ field: 'title', op: 'is', value: 'Buyer' })).toBe('field');
  });

  it('keeps the units chosen when a Unit filter changes its test', () => {
    expect(unitFilter('in_or_inside', { field: 'group', op: 'in', values: ['Finance'] })).toEqual({
      field: 'group',
      op: 'in_or_inside',
      values: ['Finance'],
    });
  });

  it('asks for a value before a list filter counts', () => {
    expect(filterProblem({ field: 'group', op: 'in', values: [] })).toBe('Choose at least one.');
  });

  it("adds Title and Reports to, unless the project has its own", () => {
    expect(withBuiltinFields([]).map((field) => field.key)).toEqual(['title', 'reports_to']);
    expect(withBuiltinFields([{ key: 'reports_to', label: 'Manager', kind: 'person' }]).map((f) => f.label)).toEqual([
      'Title',
      'Manager',
    ]);
  });

  it('says how the step is saved', () => {
    expect(savedAs([], false)).toContain('Nobody is named');
    expect(savedAs([{ field: 'username', op: 'one_of', values: ['dana'] }], true)).toContain('assignee');
  });
});
