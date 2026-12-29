/**
 * How long the organization keeps each kind of its data, and the audit log's
 * archived months.
 *
 * Read from `GET /api/v1/organization/retention` and `GET /api/v1/audit/archive`.
 * What a period is called, whether a typed one may be sent, and how an archived
 * part becomes rows of a spreadsheet are all decidable without a network, so
 * they live here, tested, and the pages only draw them.
 */
import type { AuditOperation } from './auditOperations';
import { toCsv } from './csv';

/** The kinds of data an organization sets a period for, in the order the page shows them. */
export const RETENTION_KINDS = [
  'finished_instances',
  'archived_instances',
  'archived_audit',
  'variable_snapshots',
  'completed_jobs',
  'read_notifications',
  'unread_notifications',
] as const;

/** One change to a kind's period. `days` is null when it returned the kind to the installation's period, 0 when it keeps the data for ever. */
export interface RetentionChange {
  id: string;
  kind: string;
  days: number | null;
  /** RFC 3339: when the change applies. A shorter period waits a week. */
  effective_at: string;
  reason: string;
  set_by: string;
  set_at: string;
}

/** One kind's period as the engine sends it. */
export interface RetentionSetting {
  kind: string;
  /** The organization's change in force; null when the installation's period applies. */
  in_force: RetentionChange | null;
  /** A newer change waiting for its time. */
  waiting: RetentionChange | null;
  /** The installation's period; 0 keeps the data for ever. */
  installation_days: number;
  /** The shortest period the organization may set, other than 0. */
  floor_days: number;
}

/** Where the period in force comes from. */
export type RetentionSource = 'organization' | 'installation';

export function retentionSource(setting: RetentionSetting): RetentionSource {
  return setting.in_force && setting.in_force.days !== null ? 'organization' : 'installation';
}

/** The period in force, in days; 0 keeps the data for ever. */
export function daysInForce(setting: RetentionSetting): number {
  const own = setting.in_force?.days;
  return own === null || own === undefined ? setting.installation_days : own;
}

/** The kinds in the page's order. A kind this build does not know goes last rather than missing. */
export function orderSettings(settings: readonly RetentionSetting[]): RetentionSetting[] {
  const known: readonly string[] = RETENTION_KINDS;
  const rank = (kind: string) => {
    const at = known.indexOf(kind);
    return at === -1 ? known.length : at;
  };
  return [...settings].sort((a, b) => rank(a.kind) - rank(b.kind));
}

/** What a kind is called. The raw kind, readable, when the catalogue has no words for it. */
export function retentionKindLabel(kind: string, t: (key: string) => string): string {
  const key = `retention.kind.${kind}`;
  const label = t(key);
  return label === key ? kind.replaceAll('_', ' ') : label;
}

/** What a kind keeps, in a sentence; empty for a kind this build does not know. */
export function retentionKindHelp(kind: string, t: (key: string) => string): string {
  const key = `retention.help.${kind}`;
  const help = t(key);
  return help === key ? '' : help;
}

type Translate = (key: string, values?: Record<string, string | number>) => string;

/** A period in words: "Kept for ever", "1 day", "90 days". */
export function periodText(days: number, t: Translate): string {
  return days === 0 ? t('retention.forEver') : t('retention.days', { days });
}

/** Why a typed period cannot be sent, or null when it can. */
export type DraftProblem = 'days' | 'floor' | 'reason';

/**
 * Whether a period an administrator typed may be sent. The engine decides the
 * same again; this only spares a round trip and says why before it is made.
 */
export function retentionDraftProblem(setting: RetentionSetting, days: number | string, reason: string): DraftProblem | null {
  const value = typeof days === 'number' ? days : Number(days);
  if (days === '' || !Number.isInteger(value) || value < 0) return 'days';
  if (value > 0 && value < setting.floor_days) return 'floor';
  if (reason.trim() === '') return 'reason';
  return null;
}

/** One sealed part of an archived month, as the engine lists it. */
export interface AuditArchivePart {
  id: string;
  organization_id: string;
  /** RFC 3339: the first moment of the month, in UTC. */
  month: string;
  /** A month that held more than one part's worth is kept in several, numbered from 1. */
  part: number;
  archived_at: string;
  entries: number;
  batch_operations: number;
  deviation_requests: number;
  first_at: string;
  last_at: string;
}

/** One audit entry as it stood when its month was archived. */
export interface ArchivedAuditEntry {
  id: string;
  created_at: string;
  seq: number;
  project_id: string;
  instance_id?: string;
  type: string;
  node_id?: string;
  node_name?: string;
  message: string;
  narrative?: string;
  actor: string;
}

/** A finished batch operation as it was archived. */
export interface ArchivedBatchOperation {
  id: string;
  project_id: string;
  kind: string;
  reason: string;
  requested_by: string;
  requested_at: string;
  status: string;
  total: number;
  succeeded: number;
  failed: number;
  skipped: number;
  finished_at?: string;
  stopped_by?: string;
  stop_reason?: string;
  items: { instance_id: string; status: string; detail?: string; settled_at?: string }[];
}

/** A decided request for a second administrator, as it was archived. */
export interface ArchivedDeviationRequest {
  id: string;
  kind: string;
  status: string;
  project_id: string;
  instance_id?: string;
  requested_by: string;
  reason: string;
  decided_by?: string;
  decision_reason?: string;
  decided_at?: string;
  self_approved: boolean;
  created_at: string;
}

/** One opened part and everything it keeps. */
export interface AuditArchive {
  part: AuditArchivePart;
  entries: ArchivedAuditEntry[];
  batch_operations: ArchivedBatchOperation[];
  deviation_requests: ArchivedDeviationRequest[];
}

/** An archived entry in the live log's shape, so the same table draws both. */
export function entryAsOperation(entry: ArchivedAuditEntry): AuditOperation {
  return {
    id: entry.id,
    at: entry.created_at,
    actor: entry.actor,
    type: entry.type,
    project_id: entry.project_id,
    instance_id: entry.instance_id,
    node_id: entry.node_id,
    node_name: entry.node_name,
    narrative: entry.narrative || entry.message,
  };
}

/**
 * The month a part covers, in words, in the reader's locale: "March 2025". The
 * month is a UTC calendar month, so it is named in UTC; in the reader's own
 * zone its first moment can fall on the last day of the month before.
 */
export function archiveMonthText(part: Pick<AuditArchivePart, 'month'>, locale?: string): string {
  const month = new Date(part.month);
  if (Number.isNaN(month.getTime())) return part.month;
  return month.toLocaleDateString(locale, { year: 'numeric', month: 'long', timeZone: 'UTC' });
}

/** The columns of an archived part's spreadsheet: those the engine's own CSV export has. */
export const ARCHIVE_CSV_HEADERS = [
  'id',
  'at',
  'seq',
  'actor',
  'type',
  'project_id',
  'instance_id',
  'node_id',
  'node_name',
  'narrative',
] as const;

/** An archived part's entries as a CSV document. Formula-safe: see domain/csv. */
export function archiveCsv(entries: readonly ArchivedAuditEntry[]): string {
  return toCsv(
    ARCHIVE_CSV_HEADERS,
    entries.map((e) => [
      e.id,
      e.created_at,
      e.seq,
      e.actor,
      e.type,
      e.project_id,
      e.instance_id,
      e.node_id,
      e.node_name,
      e.narrative || e.message,
    ]),
  );
}

/** The file an archived part is saved as: "audit-2025-03.csv", or "audit-2025-03-part-2.csv" for a later part. */
export function archiveFilename(part: Pick<AuditArchivePart, 'month' | 'part'>): string {
  const month = part.month.slice(0, 7);
  return part.part > 1 ? `audit-${month}-part-${part.part}.csv` : `audit-${month}.csv`;
}
