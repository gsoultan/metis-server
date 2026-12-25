import { describe, expect, it } from 'bun:test';

import { combine, fromDirectory, mappingOf, needALook, runnableSources, sourceOf, withPlaceMapping } from './directorySync';
import type { ParticipantSource } from './participantImport';

const source = (id: string, enabled = true, mapping?: Record<string, unknown>): ParticipantSource => ({
  id, name: id, kind: 'http', on_missing: 'leave', enabled, config: mapping ? { url: 'https://x', mapping } : { url: 'https://x' },
});

describe('mappingOf', () => {
  it('reads a source mapping and drops what is not a field name', () => {
    expect(mappingOf(source('a', true, { unit: 'dept', title: '', roles: 3 }))).toEqual({ unit: 'dept' });
    expect(mappingOf(source('a'))).toEqual({});
  });
});

describe('withPlaceMapping', () => {
  it('sets the place keys and keeps every other key', () => {
    const out = withPlaceMapping({ username: 'login', unit: 'old' }, { unit: 'dept', title: ' job ', roles: '' });
    expect(out).toEqual({ username: 'login', unit: 'dept', title: 'job' });
  });
  it('clears a place key left empty', () => {
    expect(withPlaceMapping({ unit: 'dept' }, { unit: '' })).toEqual({});
  });
});

describe('sourceOf', () => {
  it('finds the source that wrote somebody, and nothing for somebody added by hand', () => {
    const sources = [source('hr'), source('crm')];
    expect(sourceOf({ synced_from: 'crm' }, sources)?.id).toBe('crm');
    expect(sourceOf({}, sources)).toBeUndefined();
    expect(sourceOf({ synced_from: 'gone' }, sources)).toBeUndefined();
  });
});

describe('runnableSources', () => {
  it('leaves out a source that is switched off', () => {
    expect(runnableSources([source('a'), source('b', false)]).map((s) => s.id)).toEqual(['a']);
  });
});

describe('fromDirectory', () => {
  it('tells a directory role from one given by hand', () => {
    expect(fromDirectory({ directory_roles: ['Approver'] }, 'Approver')).toBe(true);
    expect(fromDirectory({ directory_roles: ['Approver'] }, 'Buyer')).toBe(false);
    expect(fromDirectory({}, 'Buyer')).toBe(false);
  });
});

describe('combine', () => {
  it('adds several syncs up into one result', () => {
    const out = combine([
      { created: 1, updated: 0, groups: 0, moved: 1, changes: [{ username: 'dewi', change: 'moved' }] },
      { created: 0, updated: 2, groups: 0, deactivated: 1, notes: [{ line: 3, reason: 'Legal is not a unit' }], changes_cut: true },
    ]);
    expect(out.created).toBe(1);
    expect(out.updated).toBe(2);
    expect(out.moved).toBe(1);
    expect(out.deactivated).toBe(1);
    expect(out.changes).toHaveLength(1);
    expect(out.notes).toHaveLength(1);
    expect(out.changes_cut).toBe(true);
  });
});

describe('needALook', () => {
  it('lists rows not written before rows written with a note', () => {
    const out = needALook({ created: 0, updated: 0, groups: 0, problems: [{ line: 9, reason: 'p' }], notes: [{ line: 1, reason: 'n' }] });
    expect(out.map((p) => p.reason)).toEqual(['p', 'n']);
  });
});
