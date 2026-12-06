/**
 * What the platform team sees from Global: the installation's servers,
 * databases and background work, every organization and its use, the team
 * itself, and the organizations a member has assigned themselves to. Kept
 * apart from React so what the pages say about each can be tested alone.
 * The shapes mirror the engine's entities.Platform*.
 */
import { machineStatus, type Machine } from './machines';

/** OWNER or SUPER_ADMIN. */
export type PlatformRole = 'OWNER' | 'SUPER_ADMIN';

/** What the signed-in account is on the platform. */
export interface PlatformStanding {
  role?: PlatformRole;
  /** Named in METIS_PLATFORM_ADMINS: the owner's authority, whatever role says. */
  named_by_operator?: boolean;
  /** The owner offered this account the ownership, and it has not answered. */
  ownership_offered?: boolean;
}

/** Whether the account decides who is on the team. */
export function actsAsOwner(s: PlatformStanding | undefined): boolean {
  return !!s && (s.role === 'OWNER' || !!s.named_by_operator);
}

export interface PlatformTeamMember {
  account_id: string;
  username: string;
  display_name?: string;
  email?: string;
  role: PlatformRole;
  granted_by?: string;
  added_at: string;
  /** Set while the owner's offer of the ownership to this member stands. */
  ownership_offered_at?: string;
}

/** The owner first, then the super administrators by name. */
export function teamInOrder(members: PlatformTeamMember[]): PlatformTeamMember[] {
  return [...members].sort((a, b) => {
    if (a.role !== b.role) return a.role === 'OWNER' ? -1 : 1;
    return a.username.localeCompare(b.username);
  });
}

export interface PlatformOrganization {
  id: string;
  name: string;
  description?: string;
  created_at: string;
  suspended_at?: string;
  suspended_by?: string;
  suspension_reason?: string;
}

export interface PlatformOrganizationUsage {
  id: string;
  name: string;
  suspended?: boolean;
  members: number;
  administrators: number;
  projects: number;
  running_processes: number;
  waiting_tasks: number;
}

export interface PlatformDatabase {
  /** "main", or an environment's id. */
  name: string;
  size_bytes: number;
  connections: number;
  max_connections: number;
  pool_in_use: number;
  pool_size: number;
  /** Why it could not be read; the figures are then zero. */
  error?: string;
}

export interface PlatformJobs {
  waiting: number;
  oldest_waiting_since?: string;
  running: number;
  failed: number;
}

export interface PlatformOverview {
  at: string;
  servers: Machine[];
  databases: PlatformDatabase[];
  jobs: PlatformJobs;
  organizations: PlatformOrganizationUsage[];
}

export interface PlatformAssignment {
  id: string;
  account_id: string;
  username?: string;
  organization_id: string;
  organization_name?: string;
  role: string;
  reason: string;
  assigned_at: string;
  expires_at: string;
  ended_at?: string;
}

/** The roles a member of the team can assign themselves, as an organization's members hold them. */
export const ASSIGNMENT_ROLES = ['ADMIN', 'DESIGNER', 'OPERATOR', 'VIEWER'] as const;

/** The usual and the longest assignment, in days, as the engine allows. */
export const ASSIGNMENT_DEFAULT_DAYS = 7;
export const ASSIGNMENT_MAX_DAYS = 90;

/** Whether the assignment still lets its holder in at the time. */
export function assignmentOpen(a: PlatformAssignment, at: Date): boolean {
  return !a.ended_at && at.getTime() < new Date(a.expires_at).getTime();
}

/** The open assignments, the one ending soonest first. */
export function openAssignments(list: PlatformAssignment[], at: Date): PlatformAssignment[] {
  return list
    .filter((a) => assignmentOpen(a, at))
    .sort((a, b) => new Date(a.expires_at).getTime() - new Date(b.expires_at).getTime());
}

/** The open assignment into the organization, if there is one. */
export function assignmentInto(list: PlatformAssignment[], organizationId: string, at: Date): PlatformAssignment | undefined {
  return openAssignments(list, at).find((a) => a.organization_id === organizationId);
}

/** Jobs waiting this long are worth a warning: a worker should have taken them. */
export const JOBS_LATE_AFTER_SECONDS = 60;

/** What needs attention on the Overview, most pressing first. */
export type OverviewWarning =
  | { kind: 'database'; name: string; error: string }
  | { kind: 'server'; name: string; quietSeconds: number }
  | { kind: 'jobs'; waiting: number; seconds: number };

export function overviewWarnings(o: PlatformOverview): OverviewWarning[] {
  const at = new Date(o.at);
  const out: OverviewWarning[] = [];
  for (const d of o.databases) {
    if (d.error) out.push({ kind: 'database', name: d.name, error: d.error });
  }
  for (const m of o.servers) {
    if (machineStatus(m, at) !== 'running') {
      const quietSeconds = Math.max(0, Math.round((at.getTime() - new Date(m.last_seen_at).getTime()) / 1000));
      out.push({ kind: 'server', name: m.name, quietSeconds });
    }
  }
  if (o.jobs.waiting > 0 && o.jobs.oldest_waiting_since) {
    const seconds = Math.round((at.getTime() - new Date(o.jobs.oldest_waiting_since).getTime()) / 1000);
    if (seconds > JOBS_LATE_AFTER_SECONDS) out.push({ kind: 'jobs', waiting: o.jobs.waiting, seconds });
  }
  return out;
}

/** A size in bytes, in words: "512 B", "3.4 MB", "1.2 GB". */
export function bytesLabel(bytes: number): string {
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return unit === 0 ? `${value} B` : `${value.toFixed(value < 10 ? 1 : 0)} ${units[unit]}`;
}

/** The share of a limit in use, 0–100, for a progress bar. */
export function percentOf(used: number, limit: number): number {
  if (limit <= 0) return 0;
  return Math.min(100, Math.round((used / limit) * 100));
}

/** The filters on the Organizations page. */
export type OrganizationFilter = 'all' | 'active' | 'suspended' | 'needsAdmin';

/** One organization as the Organizations page lists it: what it is and its use. */
export interface OrganizationRow extends PlatformOrganization {
  usage?: PlatformOrganizationUsage;
}

export function organizationRows(orgs: PlatformOrganization[], usage: PlatformOrganizationUsage[]): OrganizationRow[] {
  const byId = new Map(usage.map((u) => [u.id, u]));
  return [...orgs]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((o) => ({ ...o, usage: byId.get(o.id) }));
}

/** Whether the organization has nobody to run it. Unknown use is not counted as none. */
export function needsAdministrator(row: OrganizationRow): boolean {
  return row.usage !== undefined && row.usage.administrators === 0;
}

export function filterOrganizations(rows: OrganizationRow[], filter: OrganizationFilter, search: string): OrganizationRow[] {
  const q = search.trim().toLowerCase();
  return rows.filter((r) => {
    if (q && !r.name.toLowerCase().includes(q) && !r.id.toLowerCase().startsWith(q)) return false;
    switch (filter) {
      case 'active':
        return !r.suspended_at;
      case 'suspended':
        return !!r.suspended_at;
      case 'needsAdmin':
        return needsAdministrator(r);
      default:
        return true;
    }
  });
}

/** The totals above the Organizations table. */
export interface OrganizationTotals {
  organizations: number;
  suspended: number;
  members: number;
  projects: number;
  runningProcesses: number;
  waitingTasks: number;
}

export function organizationTotals(rows: OrganizationRow[]): OrganizationTotals {
  return rows.reduce<OrganizationTotals>(
    (t, r) => ({
      organizations: t.organizations + 1,
      suspended: t.suspended + (r.suspended_at ? 1 : 0),
      members: t.members + (r.usage?.members ?? 0),
      projects: t.projects + (r.usage?.projects ?? 0),
      runningProcesses: t.runningProcesses + (r.usage?.running_processes ?? 0),
      waitingTasks: t.waitingTasks + (r.usage?.waiting_tasks ?? 0),
    }),
    { organizations: 0, suspended: 0, members: 0, projects: 0, runningProcesses: 0, waitingTasks: 0 },
  );
}

/**
 * Who becomes an organization's administrator: an account that exists, by its
 * id, or a new one made in the organization.
 */
export type NewAdministrator =
  | { account_id: string }
  | { username: string; display_name?: string; email?: string; password: string };

/** What the form holds for an administrator, before it is sent. */
export interface AdministratorDraft {
  kind: 'new' | 'existing';
  accountId: string;
  username: string;
  displayName: string;
  email: string;
  password: string;
}

export const emptyAdministrator: AdministratorDraft = {
  kind: 'new',
  accountId: '',
  username: '',
  displayName: '',
  email: '',
  password: '',
};

/** The administrator to send, or null while the form cannot be sent. */
export function administratorOf(d: AdministratorDraft): NewAdministrator | null {
  if (d.kind === 'existing') {
    const id = d.accountId.trim();
    return id ? { account_id: id } : null;
  }
  const username = d.username.trim();
  if (!username || !d.password) return null;
  return {
    username,
    password: d.password,
    ...(d.displayName.trim() ? { display_name: d.displayName.trim() } : {}),
    ...(d.email.trim() ? { email: d.email.trim() } : {}),
  };
}

/** Whether the delete may be sent: the name typed exactly as it is. */
export function deleteConfirmed(org: { name: string; suspended_at?: string }, typed: string): boolean {
  return !!org.suspended_at && typed === org.name;
}
