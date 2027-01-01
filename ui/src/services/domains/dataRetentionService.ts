/**
 * How long the organization keeps each kind of its data, and the audit log's
 * archived months.
 *
 * Over REST: these are the public endpoints the engine documents, so the pages
 * read what an administrator's script would. Every call is an organization
 * administrator's; the engine refuses anybody else.
 */
import type { AuditArchive, AuditArchivePart, RetentionChange, RetentionSetting } from '../../domain/dataRetention';
import { raiseIfRefused } from '../raise';
import { requestJSON } from '../shared/rest';

export const dataRetentionService = {
  /** Every kind's period: the organization's own, one waiting, the installation's and the shortest allowed. */
  async listSettings(signal?: AbortSignal): Promise<RetentionSetting[]> {
    const reply = await requestJSON<{ settings?: RetentionSetting[]; err?: string }>('/organization/retention', { signal });
    return raiseIfRefused(reply).settings ?? [];
  },

  /**
   * Sets a kind's period, with a reason. `days` is 0 to keep the data for ever,
   * or null to follow the installation again; it is always sent, because the
   * engine refuses a body that does not say which.
   */
  async setPeriod(kind: string, days: number | null, reason: string, signal?: AbortSignal): Promise<RetentionChange | undefined> {
    const reply = await requestJSON<{ change?: RetentionChange; err?: string }>(
      `/organization/retention/${encodeURIComponent(kind)}`,
      { method: 'PUT', body: { days, reason }, signal },
    );
    return raiseIfRefused(reply).change;
  },

  /** One kind's changes, newest first. */
  async history(kind: string, signal?: AbortSignal): Promise<RetentionChange[]> {
    const reply = await requestJSON<{ changes?: RetentionChange[]; err?: string }>(
      `/organization/retention/${encodeURIComponent(kind)}/history`,
      { signal },
    );
    return raiseIfRefused(reply).changes ?? [];
  },

  /** The archived months' parts, newest first. */
  async listArchive(signal?: AbortSignal): Promise<AuditArchivePart[]> {
    const reply = await requestJSON<{ parts?: AuditArchivePart[]; err?: string }>('/audit/archive', { signal });
    return raiseIfRefused(reply).parts ?? [];
  },

  /** One part and everything it keeps. */
  async openArchive(id: string, signal?: AbortSignal): Promise<AuditArchive> {
    const reply = await requestJSON<Partial<AuditArchive> & { err?: string }>(`/audit/archive/${encodeURIComponent(id)}`, { signal });
    const opened = raiseIfRefused(reply);
    return {
      part: opened.part as AuditArchivePart,
      entries: opened.entries ?? [],
      batch_operations: opened.batch_operations ?? [],
      deviation_requests: opened.deviation_requests ?? [],
    };
  },
};
