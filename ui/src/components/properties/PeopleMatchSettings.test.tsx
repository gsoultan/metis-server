/**
 * A user step offered to the people whose details match: choosing it, leaving
 * it, and the rule the panel writes.
 */
import { describe, expect, it } from 'bun:test';
import { isValidElement, type ReactElement, type ReactNode } from 'react';

import type { PersonField } from '../../domain/personFields';
import type { BPMNNodeData } from '../../types/bpmn';
import { AssignmentFields } from './AssignmentSettings';
import { PeopleMatchFields } from './PeopleMatchSettings';

const FIELDS: PersonField[] = [
  { key: 'department', label: 'Department', kind: 'text' },
  { key: 'grade', label: 'Grade', kind: 'choice', options: ['Staff', 'Supervisor', 'Manager'] },
];

const step = (settings: Record<string, unknown>) =>
  ({ label: 'Approve the claim', nodeType: 'userTask', ...settings }) as BPMNNodeData;

function elementsIn(node: ReactNode): ReactElement<Record<string, unknown>>[] {
  if (Array.isArray(node)) return node.flatMap(elementsIn);
  if (!isValidElement<Record<string, unknown>>(node)) return [];
  return [node, ...elementsIn(node.props.children as ReactNode)];
}

function fieldsFor(settings: Record<string, unknown>, personFields?: PersonField[]) {
  const written: Partial<BPMNNodeData>[] = [];
  const tree = AssignmentFields({
    data: step(settings),
    onUpdate: (change) => written.push(change),
    people: [{ value: 'dana', label: 'Dana' }],
    teams: [{ value: 'finance', label: 'finance' }],
    personFields,
  });
  return { tree, written, elements: elementsIn(tree) };
}

describe('offering a step to the people who match', () => {
  it('is a way to choose only where the engine reads it', () => {
    const control = fieldsFor({}, FIELDS).elements.find((el) => el.props['aria-label'] === 'Who is asked');
    expect((control?.props.data as { value: string }[]).map((option) => option.value)).toContain('match');

    const manual = fieldsFor({}).elements.find((el) => el.props['aria-label'] === 'Who is asked');
    expect((manual?.props.data as { value: string }[]).map((option) => option.value)).not.toContain('match');
  });

  it('starts a rule on the first field, and forgets whoever was named', () => {
    const { elements, written } = fieldsFor({ assignee: 'dana' }, FIELDS);
    const control = elements.find((el) => el.props['aria-label'] === 'Who is asked');
    (control?.props.onChange as (value: string) => void)('match');
    expect(written).toEqual([
      {
        assignmentMode: 'match',
        assignee: '',
        candidateUsers: [],
        candidateGroups: [],
        people_match: {
          where: [{ field: 'department', op: 'is' }],
          starter_details: 'at_start',
          include_starter: false,
          exclude_deciders: false,
        },
      },
    ]);
  });

  it('forgets the rule when the step goes back to one person', () => {
    const rule = { where: [{ field: 'grade', op: 'is', value: 'Manager' }] };
    const { elements, written } = fieldsFor({ people_match: rule }, FIELDS);
    const control = elements.find((el) => el.props['aria-label'] === 'Who is asked');
    expect(control?.props.value).toBe('match');
    (control?.props.onChange as (value: string) => void)('direct');
    expect(written).toEqual([
      { assignmentMode: 'direct', candidateUsers: [], candidateGroups: [], people_match: undefined },
    ]);
  });

  it('writes the fallback team and the starter switch into the rule', () => {
    const changes: unknown[] = [];
    const tree = PeopleMatchFields({
      match: { where: [{ field: 'grade', op: 'at_least', value: 'Supervisor' }] },
      onChange: (next) => changes.push(next),
      fields: FIELDS,
      people: [],
      teams: [{ value: 'finance', label: 'finance' }],
    });
    const elements = elementsIn(tree);
    const fallback = elements.find((el) => el.props.label === 'If nobody matches');
    (fallback?.props.onChange as (value: string) => void)('finance');
    const starter = elements.find((el) => el.props.label === 'The starter may get it too');
    (starter?.props.onChange as (event: unknown) => void)({ currentTarget: { checked: true } });
    expect(changes).toEqual([
      { where: [{ field: 'grade', op: 'at_least', value: 'Supervisor' }], fallback_group: 'finance' },
      { where: [{ field: 'grade', op: 'at_least', value: 'Supervisor' }], include_starter: true },
    ]);
  });
});
