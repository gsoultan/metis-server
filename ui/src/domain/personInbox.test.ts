import { describe, expect, test } from 'bun:test';

import { filterInbox, inboxOrganizations, mailAddresses, mergeInbox } from './personInbox';
import type { PersonProject, PersonTask } from '../services/domains/peopleService';

const project = (id: string, organization: string, email?: string): PersonProject => ({
  id,
  name: `${organization} project`,
  organization: { id: organization.toLowerCase(), name: organization },
  open: 1,
  email,
});
const task = (id: string, name: string, due?: string, created = '2026-12-01T00:00:00Z'): PersonTask => ({
  id,
  name,
  status: 'unclaimed',
  due_date: due,
  created_at: created,
});

const acme = project('a', 'Acme', 'budi@acme.test');
const globex = project('g', 'Globex', 'budi@globex.test');

describe('one inbox across organizations', () => {
  const rows = mergeInbox([
    { project: acme, tasks: [task('t1', 'Sign off capex', '2027-01-02T00:00:00Z'), task('t2', 'Read the minutes')] },
    {
      project: globex,
      tasks: [task('t3', 'Approve payment run', '2026-12-29T00:00:00Z'), task('t4', 'Old one', undefined, '2026-11-01T00:00:00Z')],
      because: { t3: { positions: [{ group_id: 'g1', group_name: 'Finance', kind: 'Division', head: true }] } },
    },
  ]);

  test('lists every project, the soonest due first, then the oldest of the rest', () => {
    expect(rows.map((row) => row.task.id)).toEqual(['t3', 't1', 't4', 't2']);
    expect(rows[0].project).toBe(globex);
    expect(rows[0].reason?.positions?.[0].group_name).toBe('Finance');
    expect(rows[1].reason).toBeUndefined();
  });

  test('counts each organization, by name', () => {
    expect(inboxOrganizations(rows)).toEqual([
      { id: 'acme', name: 'Acme', count: 2 },
      { id: 'globex', name: 'Globex', count: 2 },
    ]);
  });

  test('filters by organization and by the task name', () => {
    expect(filterInbox(rows, 'acme', '').map((row) => row.task.id)).toEqual(['t1', 't2']);
    expect(filterInbox(rows, null, ' APPROVE ').map((row) => row.task.id)).toEqual(['t3']);
    expect(filterInbox(rows, 'acme', 'approve')).toEqual([]);
  });

  test('says where each organization writes only when there are several', () => {
    expect(mailAddresses([globex, acme, project('a2', 'Acme', 'other@acme.test')])).toEqual([
      { organization: 'Acme', email: 'budi@acme.test' },
      { organization: 'Globex', email: 'budi@globex.test' },
    ]);
    expect(mailAddresses([acme])).toEqual([]);
    expect(mailAddresses([acme, project('g', 'Globex')])).toEqual([{ organization: 'Acme', email: 'budi@acme.test' }]);
  });
});
