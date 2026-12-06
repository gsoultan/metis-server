import { describe, expect, it } from 'bun:test';

import { onTeam } from '../hooks/usePlatformStanding';
import type { Machine } from './machines';
import {
  actsAsOwner,
  administratorOf,
  emptyAdministrator,
  assignmentInto,
  bytesLabel,
  deleteConfirmed,
  filterOrganizations,
  openAssignments,
  organizationRows,
  organizationTotals,
  overviewWarnings,
  percentOf,
  teamInOrder,
  type PlatformAssignment,
  type PlatformOverview,
  type PlatformTeamMember,
} from './platform';

const at = '2026-12-06T10:00:00Z';

const machine = (name: string, lastSeen: string): Machine => ({
  id: name,
  name,
  role: 'all',
  started_at: '2026-12-06T09:00:00Z',
  last_seen_at: lastSeen,
});

const overview = (over: Partial<PlatformOverview> = {}): PlatformOverview => ({
  at,
  servers: [machine('one', '2026-12-06T09:59:50Z')],
  databases: [{ name: 'main', size_bytes: 1, connections: 1, max_connections: 100, pool_in_use: 1, pool_size: 10 }],
  jobs: { waiting: 0, running: 0, failed: 0 },
  organizations: [],
  ...over,
});

describe('who sees the Global pages', () => {
  it('is the team and the accounts the operator names', () => {
    expect(onTeam({ role: 'SUPER_ADMIN' })).toBe(true);
    expect(onTeam({ named_by_operator: true })).toBe(true);
    expect(onTeam({})).toBe(false);
    expect(onTeam(undefined)).toBe(false);
  });

  it('gives the owner’s authority to the owner and to an account the operator names', () => {
    expect(actsAsOwner({ role: 'OWNER' })).toBe(true);
    expect(actsAsOwner({ role: 'SUPER_ADMIN', named_by_operator: true })).toBe(true);
    expect(actsAsOwner({ role: 'SUPER_ADMIN' })).toBe(false);
  });
});

describe('the team', () => {
  it('lists the owner first, then by name', () => {
    const m = (username: string, role: PlatformTeamMember['role']): PlatformTeamMember => ({
      account_id: username, username, role, added_at: at,
    });
    expect(teamInOrder([m('zed', 'SUPER_ADMIN'), m('ann', 'SUPER_ADMIN'), m('owner', 'OWNER')]).map((x) => x.username))
      .toEqual(['owner', 'ann', 'zed']);
  });
});

describe('what needs attention on the Overview', () => {
  it('is nothing when all is well', () => {
    expect(overviewWarnings(overview())).toEqual([]);
  });

  it('names a database that could not be read, a quiet server and late jobs', () => {
    const warnings = overviewWarnings(
      overview({
        servers: [machine('one', '2026-12-06T09:59:50Z'), machine('two', '2026-12-06T09:58:00Z')],
        databases: [{ name: 'main', size_bytes: 0, connections: 0, max_connections: 0, pool_in_use: 0, pool_size: 0, error: 'refused' }],
        jobs: { waiting: 3, oldest_waiting_since: '2026-12-06T09:58:30Z', running: 0, failed: 0 },
      }),
    );
    expect(warnings).toEqual([
      { kind: 'database', name: 'main', error: 'refused' },
      { kind: 'server', name: 'two', quietSeconds: 120 },
      { kind: 'jobs', waiting: 3, seconds: 90 },
    ]);
  });

  it('does not warn of jobs waiting under a minute', () => {
    expect(overviewWarnings(overview({ jobs: { waiting: 2, oldest_waiting_since: '2026-12-06T09:59:30Z', running: 0, failed: 0 } })))
      .toEqual([]);
  });
});

describe('sizes and shares', () => {
  it('says a size in the unit that reads best', () => {
    expect(bytesLabel(512)).toBe('512 B');
    expect(bytesLabel(3.4 * 1024 * 1024)).toBe('3.4 MB');
    expect(bytesLabel(250 * 1024 * 1024 * 1024)).toBe('250 GB');
  });

  it('keeps a share between 0 and 100', () => {
    expect(percentOf(48, 200)).toBe(24);
    expect(percentOf(5, 0)).toBe(0);
    expect(percentOf(300, 200)).toBe(100);
  });
});

describe('the Organizations list', () => {
  const rows = organizationRows(
    [
      { id: 'b0', name: 'Beta', created_at: at, suspended_at: at },
      { id: 'a0', name: 'Acme', created_at: at },
      { id: 'c0', name: 'Cyan', created_at: at },
    ],
    [
      { id: 'a0', name: 'Acme', members: 4, administrators: 1, projects: 2, running_processes: 5, waiting_tasks: 3 },
      { id: 'b0', name: 'Beta', suspended: true, members: 1, administrators: 0, projects: 0, running_processes: 0, waiting_tasks: 0 },
    ],
  );

  it('is by name, each with its use where the Overview has it', () => {
    expect(rows.map((r) => r.name)).toEqual(['Acme', 'Beta', 'Cyan']);
    expect(rows[0].usage?.members).toBe(4);
    expect(rows[2].usage).toBeUndefined();
  });

  it('filters by status, by need of an administrator, and by name or id', () => {
    expect(filterOrganizations(rows, 'active', '').map((r) => r.name)).toEqual(['Acme', 'Cyan']);
    expect(filterOrganizations(rows, 'suspended', '').map((r) => r.name)).toEqual(['Beta']);
    expect(filterOrganizations(rows, 'needsAdmin', '').map((r) => r.name)).toEqual(['Beta']);
    expect(filterOrganizations(rows, 'all', 'ac').map((r) => r.name)).toEqual(['Acme']);
    expect(filterOrganizations(rows, 'all', 'c0').map((r) => r.name)).toEqual(['Cyan']);
  });

  it('adds up the totals', () => {
    expect(organizationTotals(rows)).toEqual({
      organizations: 3, suspended: 1, members: 5, projects: 2, runningProcesses: 5, waitingTasks: 3,
    });
  });
});

describe('assignments', () => {
  const a = (id: string, expires: string, ended?: string): PlatformAssignment => ({
    id, account_id: 'me', organization_id: id, role: 'VIEWER', reason: 'r', assigned_at: at, expires_at: expires, ended_at: ended,
  });
  const list = [a('late', '2026-12-09T00:00:00Z'), a('soon', '2026-12-07T00:00:00Z'), a('over', '2026-12-05T00:00:00Z'), a('ended', '2026-12-10T00:00:00Z', at)];

  it('lists the open ones, ending soonest first', () => {
    expect(openAssignments(list, new Date(at)).map((x) => x.id)).toEqual(['soon', 'late']);
  });

  it('finds the open one into an organization', () => {
    expect(assignmentInto(list, 'soon', new Date(at))?.id).toBe('soon');
    expect(assignmentInto(list, 'ended', new Date(at))).toBeUndefined();
  });
});

describe('deleting an organization', () => {
  it('needs it suspended and its name typed exactly', () => {
    expect(deleteConfirmed({ name: 'Beta', suspended_at: at }, 'Beta')).toBe(true);
    expect(deleteConfirmed({ name: 'Beta', suspended_at: at }, 'beta')).toBe(false);
    expect(deleteConfirmed({ name: 'Beta', suspended_at: at }, 'Beta ')).toBe(false);
    expect(deleteConfirmed({ name: 'Beta' }, 'Beta')).toBe(false);
  });
});

describe('the administrator a form sends', () => {
  it('is an account that exists, by its id', () => {
    expect(administratorOf({ ...emptyAdministrator, kind: 'existing', accountId: ' 01a2 ' })).toEqual({ account_id: '01a2' });
    expect(administratorOf({ ...emptyAdministrator, kind: 'existing' })).toBeNull();
  });

  it('is a new account with a username and a password, and only the rest that was filled in', () => {
    expect(administratorOf({ ...emptyAdministrator, username: ' gina ', password: 'pw' })).toEqual({ username: 'gina', password: 'pw' });
    expect(administratorOf({ ...emptyAdministrator, username: 'gina', password: 'pw', email: 'g@x.io' })).toEqual({
      username: 'gina', password: 'pw', email: 'g@x.io',
    });
    expect(administratorOf({ ...emptyAdministrator, username: 'gina' })).toBeNull();
    expect(administratorOf({ ...emptyAdministrator, password: 'pw' })).toBeNull();
  });
});
