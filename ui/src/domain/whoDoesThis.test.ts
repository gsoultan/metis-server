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

  it('saves "any filter" as one rule per filter, everyone any of them finds', () => {
    const filters = [
      { field: 'group', op: 'in', values: ['Finance'] },
      { field: 'roles', op: 'one_of', values: ['Approver'] },
    ];
    const update = whoUpdate(filters, false, undefined, true, true);
    expect(update.people_match).toMatchObject({
      where: [],
      pick: 'all',
      rules: [{ where: [filters[0]] }, { where: [filters[1]] }],
    });
    expect(whoOf(step(update), true)).toMatchObject({ filters, any: true, advanced: false });
  });

  it('keeps "any" of plain people and units as standard candidates', () => {
    const filters = [
      { field: 'username', op: 'one_of', values: ['dana'] },
      { field: 'group', op: 'in', values: ['Finance'] },
    ];
    expect(whoUpdate(filters, false, undefined, true, true)).toEqual({
      assignee: '',
      candidateUsers: ['dana'],
      candidateGroups: ['Finance'],
      people_match: undefined,
    });
    expect(whoOf(step({ candidateUsers: ['dana'], candidateGroups: ['Finance'] }), true).any).toBe(true);
  });

  it('reads rules with names or request conditions as advanced, not as "any"', () => {
    const match = { where: [], pick: 'all', rules: [{ name: 'HR', where: [{ field: 'roles', op: 'one_of', values: ['HR'] }] }, { where: [{ field: 'title', op: 'is', value: 'Lead' }] }] };
    expect(whoOf(step({ people_match: match }), true)).toMatchObject({ advanced: true, any: false });
  });

  it('turns back to "all" as one list of conditions', () => {
    const filters = [
      { field: 'group', op: 'in', values: ['Finance'] },
      { field: 'roles', op: 'one_of', values: ['Approver'] },
    ];
    const match = whoUpdate(filters, false, undefined, true, true).people_match as never;
    expect(whoUpdate(filters, false, match, true, false).people_match).toMatchObject({ where: filters, rules: undefined, pick: undefined });
  });
});
