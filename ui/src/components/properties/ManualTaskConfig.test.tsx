/**
 * The manual step's panel: who does the step, shown and edited.
 *
 * A manual step had no field to name anybody for it — a line of free text,
 * which the engine never read, and a hint that an empty one was anybody's. A
 * task nobody was named for is an administrator's or an operator's, so the
 * panel names people the way a user step's does, with the same fields.
 */
import { afterEach, describe, expect, it, mock } from 'bun:test';
import { QueryClient } from '@tanstack/react-query';
import { isValidElement, type ReactElement, type ReactNode } from 'react';

import { appStoreDouble, resetAppStore, setAppState } from '../../testing/appStoreDouble';
import { visibleText } from '../../testing/markup';
import { renderMarkup } from '../../testing/renderMarkup';
import type { BPMNNodeData } from '../../types/bpmn';

mock.module('../../store/useAppStore', () => ({ useAppStore: appStoreDouble }));

const { ManualTaskConfig } = await import('./ManualTaskConfig');

const PROJECT = 'payments';
const PEOPLE = [
  { id: 'p1', username: 'dana', display_name: 'Dana Scully', active: true, has_credentials: true },
  { id: 'p2', username: 'eli', display_name: 'Eli Ness', active: true, has_credentials: false },
];
const TEAMS = [{ id: 'g1', name: 'warehouse' }];

afterEach(resetAppStore);

const step = (settings: Record<string, unknown>) =>
  ({ label: 'Ship the parcel', nodeType: 'manualTask', ...settings }) as BPMNNodeData;

/** The panel, with the project's People and People groups already read. */
function panel(settings: Record<string, unknown>): string {
  setAppState({ currentProjectId: PROJECT, token: 'token' });
  const client = new QueryClient();
  client.setQueryData(['participants', PROJECT], { participants: PEOPLE, err: '' });
  client.setQueryData(['participants', PROJECT, 'groups'], { groups: TEAMS, err: '' });
  return renderMarkup(<ManualTaskConfig data={step(settings)} onUpdate={() => undefined} />, client);
}

describe('who does a manual step', () => {
  it('can be one person, given it straight away', () => {
    const text = visibleText(panel({ assignee: 'dana' }));

    expect(text).toContain('Dana Scully (dana)');
    expect(text).toContain('Saved as the assignee');
  });

  it('can be people or units, one of whom takes it', () => {
    const text = visibleText(panel({ candidateUsers: ['eli'], candidateGroups: ['warehouse'] }));

    expect(text).toContain('Eli Ness');
    expect(text).toContain('warehouse');
    expect(text).toContain('these people or anyone in these units');
  });

  /* Nobody named is not anybody: it is the administrators' and the operators'. */
  it('is not said to be anybody when nobody is named', () => {
    const text = visibleText(panel({ actor: 'Warehouse manager' }));

    expect(text).not.toContain('Leave empty if anyone can pick it up');
    expect(text).toContain('it does not decide who can take the step');
  });
});

/** Every element a component returned, found without rendering any of them. */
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
const OWN_PIECES = new Set(['FilterRow', 'FilterValues']);

/** Changes the control a label or an accessible name names, and returns what the panel wrote. */
async function edit(settings: Record<string, unknown>, name: string, value: unknown, handler = 'onChange'): Promise<Partial<BPMNNodeData>[]> {
  const { AssignmentFields } = await import('./AssignmentSettings');
  const written: Partial<BPMNNodeData>[] = [];
  const fields = AssignmentFields({
    data: step(settings),
    onUpdate: (change) => written.push(change),
    people: PEOPLE.map((person) => ({ value: person.username, label: person.full_name })),
    teams: TEAMS.map((team) => ({ value: team.name, label: team.name })),
  });
  const control = elementsIn(fields).find((el) => el.props.label === name || el.props['aria-label'] === name);
  if (!control) throw new Error(`nothing on the panel is named "${name}"`);
  (control.props[handler] as (changed: unknown) => void)(value);
  return written;
}

describe('editing who does a step', () => {
  it('gives it straight to the one person chosen', async () => {
    expect(await edit({ candidateUsers: ['dana'] }, 'Give it straight to them', { currentTarget: { checked: true } }))
      .toEqual([{ assignee: 'dana', candidateUsers: [], candidateGroups: [] }]);
  });

  it('gives it to nobody when the last filter is removed', async () => {
    expect(await edit({ assignee: 'dana' }, 'Remove filter 1', undefined, 'onClick'))
      .toEqual([{ assignee: '', candidateUsers: [], candidateGroups: [] }]);
  });

  it('offers it to the people chosen', async () => {
    expect(await edit({ candidateUsers: ['dana'] }, 'Values of filter 1', ['dana', 'eli']))
      .toEqual([{ assignee: '', candidateUsers: ['dana', 'eli'], candidateGroups: [] }]);
  });

  it('offers it to the units chosen', async () => {
    expect(await edit({ candidateGroups: ['warehouse'] }, 'Values of filter 1', ['warehouse', 'returns']))
      .toEqual([{ assignee: '', candidateUsers: [], candidateGroups: ['warehouse', 'returns'] }]);
  });

  it('keeps people and units, either of whom may take it', async () => {
    expect(await edit({ candidateUsers: ['eli'], candidateGroups: ['warehouse'] }, 'Values of filter 1', ['eli', 'dana']))
      .toEqual([{ assignee: '', candidateUsers: ['eli', 'dana'], candidateGroups: ['warehouse'] }]);
  });
});
