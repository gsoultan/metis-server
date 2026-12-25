/**
 * A user step offered to the people whose details match: choosing it, leaving
 * it, and the rule the panel writes.
 */
import { describe, expect, it } from 'bun:test';
import { isValidElement, type ReactElement, type ReactNode } from 'react';

import type { PersonField } from '../../domain/personFields';
import type { BPMNNodeData } from '../../types/bpmn';
import { AssignmentFields } from './AssignmentSettings';
import { MatchOptions } from './PeopleMatchSettings';

const FIELDS: PersonField[] = [
  { key: 'department', label: 'Department', kind: 'text' },
  { key: 'grade', label: 'Grade', kind: 'choice', options: ['Staff', 'Supervisor', 'Manager'] },
];

const step = (settings: Record<string, unknown>) =>
  ({ label: 'Approve the claim', nodeType: 'userTask', ...settings }) as BPMNNodeData;

function elementsIn(node: ReactNode): ReactElement<Record<string, unknown>>[] {
  if (Array.isArray(node)) return node.flatMap(elementsIn);
  if (!isValidElement<Record<string, unknown>>(node)) return [];
  // The panel's own pieces hold no state, so what they draw is read by calling them.
  const own = typeof node.type === 'function' && OWN_PIECES.has(node.type.name)
    ? elementsIn((node.type as (props: Record<string, unknown>) => ReactNode)(node.props))
    : [];
  return [node, ...own, ...elementsIn(node.props.children as ReactNode)];
}

/** The pieces of the panel that are read by calling them: they use no hooks. */
const OWN_PIECES = new Set(['FilterRow', 'FilterValues', 'ConditionRow']);

function fieldsFor(settings: Record<string, unknown>, personFields?: PersonField[]) {
  const written: Partial<BPMNNodeData>[] = [];
  const tree = AssignmentFields({
    data: step(settings),
    onUpdate: (change) => written.push(change),
    people: [{ value: 'dana', label: 'Dana' }, { value: 'eli', label: 'Eli' }],
    teams: [{ value: 'finance', label: 'finance' }],
    unitKinds: ['Company', 'Division', 'Department'],
    personFields,
  });
  return { tree, written, elements: elementsIn(tree) };
}

const byName = (elements: ReactElement<Record<string, unknown>>[], name: string) =>
  elements.find((el) => el.props.label === name || el.props['aria-label'] === name || el.props.children === name);

describe('who does a user step, as one list of filters', () => {
  it('filters by roles and details only where the engine reads them', () => {
    const user = byName(fieldsFor({ candidateUsers: ['dana'] }, FIELDS).elements, 'What filter 1 tests');
    expect((user?.props.data as { value: string }[]).map((option) => option.value)).toEqual(['person', 'unit', 'roles', 'field']);

    const manual = byName(fieldsFor({ candidateUsers: ['dana'] }).elements, 'What filter 1 tests');
    expect((manual?.props.data as { value: string }[]).map((option) => option.value)).toEqual(['person', 'unit']);
  });

  it('keeps a plain list of people as candidate users, and one person as the assignee when given straight to them', () => {
    const { elements, written } = fieldsFor({ candidateUsers: ['dana'] }, FIELDS);
    (byName(elements, 'Give it straight to them')?.props.onChange as (event: unknown) => void)({ currentTarget: { checked: true } });
    (byName(elements, 'Values of filter 1')?.props.onChange as (values: string[]) => void)(['dana', 'eli']);
    expect(written).toEqual([
      { assignee: 'dana', candidateUsers: [], candidateGroups: [], people_match: undefined },
      { assignee: '', candidateUsers: ['dana', 'eli'], candidateGroups: [], people_match: undefined },
    ]);
  });

  it('saves people and a unit together as a rule a person must pass in full', () => {
    const { elements, written } = fieldsFor({ candidateUsers: ['dana'] }, FIELDS);
    (byName(elements, 'Add a filter')?.props.onClick as () => void)();
    expect(written).toEqual([
      {
        assignee: '',
        candidateUsers: [],
        candidateGroups: [],
        assignmentMode: 'match',
        people_match: {
          where: [
            { field: 'username', op: 'one_of', values: ['dana'] },
            { field: 'group', op: 'in', values: [] },
          ],
          starter_details: 'at_start',
          include_starter: false,
          exclude_deciders: false,
          rules: undefined,
        },
      },
    ]);
  });

  it("names the starter's manager from their position, without a field", () => {
    const rule = { where: [{ field: 'username', op: 'one_of', values: [] }] };
    const { elements, written } = fieldsFor({ people_match: rule }, FIELDS);
    (byName(elements, 'Test of filter 1')?.props.onChange as (value: string) => void)('starters_manager');
    expect((written[0].people_match as { where: unknown[] }).where).toEqual([
      { field: 'username', op: 'same_as_starter', starter_field: 'reports_to' },
    ]);
  });

  it("offers every one of the project's person fields, of every kind, beside Title and Reports to", () => {
    const every: PersonField[] = [
      { key: 'department', label: 'Department', kind: 'text' },
      { key: 'grade', label: 'Grade', kind: 'choice', options: ['Staff', 'Manager'] },
      { key: 'remote', label: 'Remote', kind: 'yes_no' },
      { key: 'buddy', label: 'Buddy', kind: 'person' },
      { key: 'limit', label: 'Approval limit', kind: 'number' },
    ];
    const rule = { where: [{ field: 'department', op: 'is', value: 'Sales' }] };
    const picker = byName(fieldsFor({ people_match: rule }, every).elements, 'Field of condition 1');
    expect((picker?.props.data as { value: string }[]).map((option) => option.value)).toEqual([
      'title',
      'reports_to',
      'department',
      'grade',
      'remote',
      'buddy',
      'limit',
    ]);
  });

  it("looks for the head of the starter's unit at the level chosen", () => {
    const rule = { where: [{ field: 'group_role', op: 'head_of_starters' }] };
    const { elements, written } = fieldsFor({ people_match: rule }, FIELDS);
    const level = byName(elements, 'Unit level of filter 1');
    expect((level?.props.data as { label: string }[]).map((option) => option.label)).toContain('Division');
    (level?.props.onChange as (value: string) => void)('Division');
    expect((written[0].people_match as { where: unknown[] }).where).toEqual([
      { field: 'group_role', op: 'head_of_starters', value: 'Division' },
    ]);
  });

  it('reads a step offered to people and units as two filters, any of which will do', () => {
    const { elements } = fieldsFor({ candidateUsers: ['dana'], candidateGroups: ['finance'] }, FIELDS);
    expect(byName(elements, 'Values of filter 1')?.props.value).toEqual(['dana']);
    expect(byName(elements, 'Values of filter 2')?.props.value).toEqual(['finance']);
    expect(byName(elements, 'How the filters combine')?.props.value).toBe('any');
  });

  it('makes a person pass both once the filters are switched to all', () => {
    const { elements, written } = fieldsFor({ candidateUsers: ['dana'], candidateGroups: ['finance'] }, FIELDS);
    (byName(elements, 'How the filters combine')?.props.onChange as (value: string) => void)('all');
    expect(written[0].people_match).toMatchObject({
      where: [
        { field: 'username', op: 'one_of', values: ['dana'] },
        { field: 'group', op: 'in', values: ['finance'] },
      ],
    });
  });

  it('writes the fallback unit and the starter switch into the rule', () => {
    const changes: unknown[] = [];
    const tree = MatchOptions({
      match: { where: [{ field: 'grade', op: 'at_least', value: 'Supervisor' }] },
      onChange: (next) => changes.push(next),
      teams: [{ value: 'finance', label: 'finance' }],
    });
    const elements = elementsIn(tree);
    (byName(elements, 'If nobody matches')?.props.onChange as (value: string) => void)('finance');
    (byName(elements, 'The starter may get it too')?.props.onChange as (event: unknown) => void)({ currentTarget: { checked: true } });
    expect(changes).toEqual([
      { where: [{ field: 'grade', op: 'at_least', value: 'Supervisor' }], fallback_group: 'finance' },
      { where: [{ field: 'grade', op: 'at_least', value: 'Supervisor' }], include_starter: true },
    ]);
  });
});
