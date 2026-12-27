import { describe, expect, test } from 'bun:test';

import {
  confirmationsFor,
  linesOf,
  positionText,
  decisionKey,
  guessMapping,
  rowsToConfirm,
  mappingForRequest,
  mappingIsComplete,
  openTasksOnRenames,
  refusedRowsCsv,
  teamsLookCommaSeparated,
  teamsWithSemicolons,
  renamesHoldingTasks,
  usesMetisNames,
  visibleRows,
  writableCount,
  type CheckedRow,
  type ImportCheck,
} from './peopleImportCheck';

describe('guessMapping', () => {
  test('maps a typical HR export, one source field per Metis field', () => {
    expect(guessMapping(['id', 'login', 'profile.full_name', 'Work_Email', 'status'])).toEqual({
      external_id: 'id',
      username: 'login',
      display_name: 'profile.full_name',
      email: 'Work_Email',
      active: 'status',
    });
  });

  test("leaves a field unmapped rather than reusing another's source", () => {
    expect(guessMapping(['user'])).toEqual({ username: 'user' });
  });
});

describe('mappingForRequest', () => {
  test('drops fields mapped to their own name and blank ones', () => {
    expect(mappingForRequest({ username: 'username', external_id: ' id ', email: '' })).toEqual({ external_id: 'id' });
  });

  test('knows when a mapping is only Metis names', () => {
    expect(usesMetisNames({ username: 'username', email: 'email' })).toBe(true);
    expect(usesMetisNames({ username: 'login' })).toBe(false);
  });

  test('needs a username', () => {
    expect(mappingIsComplete({ external_id: 'id' })).toBe(false);
    expect(mappingIsComplete({ username: 'login' })).toBe(true);
  });
});

const rows: CheckedRow[] = [
  { line: 2, outcome: 'new', username: 'ada', email: 'ada@example.com' },
  { line: 3, outcome: 'renamed', username: 'grace.h', external_id: '1002', open_tasks: 3 },
  { line: 4, outcome: 'invalid', username: '=HYPERLINK("x")', detail: 'username "x" is already on line 2' },
  { line: 5, outcome: 'conflict', username: 'alan', external_id: '1004', detail: 'belongs to 9' },
];

const check: ImportCheck = {
  read: 5,
  counts: { new: 1, renamed: 1, invalid: 1, conflict: 1, unchanged: 1 },
  fields: [],
  rows,
};

describe('a checked import', () => {
  test('counts what would be written, leaving out refused and unchanged rows', () => {
    expect(writableCount(check)).toBe(2);
    expect(openTasksOnRenames(check)).toBe(3);
    expect(renamesHoldingTasks(check)).toBe(1);
  });

  test('counts a row shared from another organization as written', () => {
    expect(writableCount({ ...check, counts: { ...check.counts, shared: 2 } })).toBe(4);
  });

  test('leaves out a row waiting to be confirmed', () => {
    expect(writableCount({ ...check, counts: { ...check.counts, confirm: 3 } })).toBe(2);
  });

  test('filters by outcome, by refused, and by search across the identifiers', () => {
    expect(visibleRows(rows, 'refused', '').map((row) => row.line)).toEqual([4, 5]);
    expect(visibleRows(rows, 'all', '1002').map((row) => row.line)).toEqual([3]);
    expect(visibleRows(rows, 'new', 'EXAMPLE').map((row) => row.line)).toEqual([2]);
  });

  test('the refused rows download as CSV a spreadsheet will not run', () => {
    const csv = refusedRowsCsv(rows);
    expect(csv.split('\r\n')[0]).toBe('"line","outcome","username","external_id","reason"');
    expect(csv).toContain(`"4","invalid","'=HYPERLINK(""x"")","",`);
    expect(csv).not.toContain('"ada"');
  });
});

describe('teams split by commas', () => {
  test('flags a value the engine would read as one team with a comma in its name', () => {
    expect(teamsLookCommaSeparated('finance, approvers')).toBe(true);
    expect(teamsWithSemicolons('finance, approvers,')).toBe('finance;approvers');
  });

  test('leaves semicolon lists, single teams and empty values alone', () => {
    expect(teamsLookCommaSeparated('head-finance;mgr-finance-surabaya')).toBe(false);
    expect(teamsLookCommaSeparated('finance')).toBe(false);
    expect(teamsLookCommaSeparated('finance,')).toBe(false);
    expect(teamsLookCommaSeparated(undefined)).toBe(false);
  });
});

describe('confirming people shared with the organization', () => {
  const candidate = { id: 'p-1', username: 'budi.s', display_name: 'Budi Santoso', from: { id: 'o-1', name: 'Acme' }, hint: 'username', same_username: true };
  const toConfirm: CheckedRow = { line: 4, outcome: 'confirm', username: 'Budi.S', external_id: 'GX-0204', candidate };

  test('lists only the rows that offer somebody to confirm', () => {
    const listed = rowsToConfirm({ read: 3, counts: { confirm: 2 }, fields: [], rows: [rows[0], toConfirm, { line: 7, outcome: 'confirm', username: 'eko' }] });
    expect(listed.map((row) => row.line)).toEqual([4]);
  });

  test('sends each answer as the source names the row, with the person it was offered', () => {
    const decisions = { [decisionKey(' Budi.S ')]: { row: toConfirm, candidate, same: true } };
    expect(Object.keys(decisions)).toEqual(['budi.s']);
    expect(confirmationsFor(decisions)).toEqual([{ username: 'Budi.S', person_id: 'p-1', same: true }]);
  });
});

describe('a person listed once per position', () => {
  test('shows every line that named them', () => {
    expect(linesOf({ line: 2, outcome: 'new', lines: [2, 5] })).toBe('2, 5');
    expect(linesOf({ line: 7, outcome: 'new' })).toBe('7');
  });

  test('says each position in words', () => {
    expect(positionText({ unit: 'Payables', title: 'Director', reports_to: 'bo' })).toBe('Payables, Director, reports to bo');
    expect(positionText({ unit: 'Finance', main: true })).toBe('Finance');
  });
});
