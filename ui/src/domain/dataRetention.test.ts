import { describe, expect, it } from 'bun:test';

import {
  ARCHIVE_CSV_HEADERS,
  RETENTION_KINDS,
  archiveCsv,
  archiveFilename,
  archiveMonthText,
  daysInForce,
  entryAsOperation,
  orderSettings,
  periodText,
  retentionDraftProblem,
  retentionKindHelp,
  retentionKindLabel,
  retentionSource,
  type ArchivedAuditEntry,
  type RetentionChange,
  type RetentionSetting,
} from './dataRetention';
import en from '../i18n/catalogues/en';
import id from '../i18n/catalogues/id';
import { format } from '../i18n/translate';

const tEn = (key: string, values?: Record<string, string | number>) => format(en, key, values);

const change = (days: number | null): RetentionChange => ({
  id: 'c1',
  kind: 'finished_instances',
  days,
  effective_at: '2026-01-08T00:00:00Z',
  reason: 'policy',
  set_by: 'ana',
  set_at: '2026-01-01T00:00:00Z',
});

const setting = (overrides: Partial<RetentionSetting> = {}): RetentionSetting => ({
  kind: 'finished_instances',
  in_force: null,
  waiting: null,
  installation_days: 30,
  floor_days: 7,
  ...overrides,
});

describe("an organization's retention period", () => {
  it("follows the installation until the organization sets its own", () => {
    expect(retentionSource(setting())).toBe('installation');
    expect(daysInForce(setting())).toBe(30);
  });

  it("is the organization's own once set, including keeping for ever", () => {
    expect(retentionSource(setting({ in_force: change(90) }))).toBe('organization');
    expect(daysInForce(setting({ in_force: change(90) }))).toBe(90);
    expect(daysInForce(setting({ in_force: change(0) }))).toBe(0);
  });

  it('is the installation\'s again after a change that returned to it', () => {
    expect(retentionSource(setting({ in_force: change(null) }))).toBe('installation');
    expect(daysInForce(setting({ in_force: change(null) }))).toBe(30);
  });

  it('says a period in words', () => {
    expect(periodText(0, tEn)).toBe('Kept for ever');
    expect(periodText(1, tEn)).toBe('1 day');
    expect(periodText(90, tEn)).toBe('90 days');
  });
});

describe('a period somebody typed', () => {
  it('needs whole days, at least the floor unless it keeps for ever, and a reason', () => {
    const s = setting({ floor_days: 30 });
    expect(retentionDraftProblem(s, '', 'why')).toBe('days');
    expect(retentionDraftProblem(s, -1, 'why')).toBe('days');
    expect(retentionDraftProblem(s, 1.5, 'why')).toBe('days');
    expect(retentionDraftProblem(s, 29, 'why')).toBe('floor');
    expect(retentionDraftProblem(s, 30, '  ')).toBe('reason');
    expect(retentionDraftProblem(s, 30, 'why')).toBeNull();
    expect(retentionDraftProblem(s, 0, 'why')).toBeNull();
  });
});

describe('the kinds', () => {
  it('come in the page order, with a kind this build does not know last', () => {
    const shuffled = ['someday_kind', ...[...RETENTION_KINDS].reverse()].map((kind) => setting({ kind }));
    expect(orderSettings(shuffled).map((s) => s.kind)).toEqual([...RETENTION_KINDS, 'someday_kind']);
  });

  it('each have a name and a sentence in every catalogue', () => {
    for (const catalogue of [en, id]) {
      const t = (key: string) => format(catalogue, key);
      for (const kind of RETENTION_KINDS) {
        expect(retentionKindLabel(kind, t)).not.toBe(kind.replaceAll('_', ' '));
        expect(retentionKindHelp(kind, t)).not.toBe('');
      }
    }
  });

  it('show an unknown kind readably rather than as a message key', () => {
    expect(retentionKindLabel('someday_kind', tEn)).toBe('someday kind');
    expect(retentionKindHelp('someday_kind', tEn)).toBe('');
  });
});

const entry: ArchivedAuditEntry = {
  id: 'e1',
  created_at: '2025-03-04T05:06:07Z',
  seq: 3,
  project_id: 'p1',
  instance_id: 'i1',
  type: 'instance_cancelled',
  message: 'cancelled',
  narrative: '=HYPERLINK("x") cancelled it',
  actor: 'ana',
};

describe('an archived month', () => {
  it('is named in UTC, so its first moment never reads as the month before', () => {
    expect(archiveMonthText({ month: '2025-03-01T00:00:00Z' }, 'en-US')).toBe('March 2025');
  });

  it('draws in the live log\'s table, with the message when there is no narrative', () => {
    expect(entryAsOperation(entry)).toMatchObject({ at: entry.created_at, narrative: entry.narrative, actor: 'ana' });
    expect(entryAsOperation({ ...entry, narrative: undefined }).narrative).toBe('cancelled');
  });

  it("saves with the engine's columns, and a formula stays text", () => {
    const [header, row] = archiveCsv([entry]).split('\r\n');
    expect(header).toBe(ARCHIVE_CSV_HEADERS.join(','));
    expect(row).toContain(`"'=HYPERLINK(""x"") cancelled it"`);
  });

  it('is saved under its month, and its part after the first', () => {
    expect(archiveFilename({ month: '2025-03-01T00:00:00Z', part: 1 })).toBe('audit-2025-03.csv');
    expect(archiveFilename({ month: '2025-03-01T00:00:00Z', part: 2 })).toBe('audit-2025-03-part-2.csv');
  });
});
