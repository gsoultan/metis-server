import { describe, expect, it } from 'bun:test';

import {
  flatTree,
  mainPosition,
  parentChoices,
  positionProblem,
  positionToSave,
  rolesToSave,
  suggestedManager,
  timeOfDay,
  unitKinds,
  unitPath,
  unitTree,
  type PersonPosition,
  type Unit,
} from './units';

const unit = (id: string, name: string, parent?: string, heads: Unit['heads'] = []): Unit => ({
  id,
  name,
  parent_id: parent,
  members: 0,
  heads,
});

const UNITS = [
  unit('co', 'Company', undefined, [{ id: 'p-ceo', username: 'ceo' }]),
  unit('fin', 'Finance', 'co'),
  unit('pay', 'Payables', 'fin'),
  unit('ops', 'Operations', 'co'),
];

describe('units as a tree', () => {
  it('nests each unit under the one it sits in, by name', () => {
    expect(flatTree(unitTree(UNITS)).map((node) => `${node.depth}:${node.unit.name}`)).toEqual([
      '0:Company',
      '1:Finance',
      '2:Payables',
      '1:Operations',
    ]);
  });

  it('puts a unit whose parent is not listed at the top', () => {
    expect(unitTree([unit('x', 'Orphan', 'gone')]).map((node) => node.unit.name)).toEqual(['Orphan']);
  });

  it('says a unit by its path', () => {
    expect(unitPath('pay', UNITS)).toBe('Company › Finance › Payables');
  });

  it('never offers to move a unit into itself or a unit inside it', () => {
    expect(parentChoices('fin', UNITS).map((choice) => choice.value)).toEqual(['co', 'ops']);
  });

  it('suggests the head of the nearest unit above as the manager', () => {
    expect(suggestedManager('pay', UNITS, 'p-dana')?.username).toBe('ceo');
    expect(suggestedManager('pay', UNITS, 'p-ceo')).toBeUndefined();
  });
});

describe('positions', () => {
  const held = (name: string, main: boolean, isHeld = true): PersonPosition => ({
    group_id: name,
    group_name: name,
    head: false,
    main,
    held: isHeld,
  });

  it('reads the main position held, or the only one held', () => {
    expect(mainPosition([held('A', false), held('B', true)])?.group_name).toBe('B');
    expect(mainPosition([held('A', false), held('B', true, false)])?.group_name).toBe('A');
    expect(mainPosition([held('A', false), held('B', false)])).toBeUndefined();
  });

  it('refuses reporting to oneself and an end before the start', () => {
    expect(positionProblem({ role: 'member', main: false, reports_to_id: 'p1' }, 'p1')).toContain('themselves');
    expect(
      positionProblem({ role: 'member', main: false, valid_from: '2026-06-01T00:00:00Z', valid_until: '2026-05-01T00:00:00Z' }, 'p1'),
    ).toContain('after the start');
  });

  it('sends a position trimmed, leaving empty values out', () => {
    expect(positionToSave({ role: 'head', main: true, title: '  Lead  ', reports_to_id: '' })).toEqual({
      role: 'head',
      main: true,
      title: 'Lead',
    });
  });

  it('takes a picked day as the start of that day', () => {
    expect(timeOfDay('2026-07-01')).toBe('2026-07-01T00:00:00Z');
    expect(timeOfDay(null)).toBeUndefined();
  });

  it('keeps each role once, whatever its case', () => {
    expect(rolesToSave([' Approver', 'approver', 'Buyer', ''])).toEqual(['Approver', 'Buyer']);
  });
});

describe('kinds of unit', () => {
  it('offers the usual kinds, then any other the organization uses, once', () => {
    expect(unitKinds([{ ...unit('t', 'Team A'), kind: 'Team' }, { ...unit('d', 'Ops'), kind: 'department' }])).toEqual([
      'Company',
      'Division',
      'Department',
      'Section',
      'Team',
    ]);
  });
});
