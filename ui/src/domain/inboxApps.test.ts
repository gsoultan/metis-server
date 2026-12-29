import { describe, expect, it } from 'bun:test';
import { actsFor, appCan, draftReady, type InboxAppDraft } from './inboxApps';

const draft = (over: Partial<InboxAppDraft> = {}): InboxAppDraft => ({
  name: 'HR portal',
  all_people: false,
  units: ['Finance'],
  include_inside: false,
  can_claim: false,
  can_complete: false,
  ...over,
});

describe('draftReady', () => {
  it('needs a name', () => {
    expect(draftReady(draft({ name: '  ' }))).toBe(false);
    expect(draftReady(draft({ name: 'x'.repeat(101) }))).toBe(false);
  });
  it('needs somebody to act for', () => {
    expect(draftReady(draft({ units: [] }))).toBe(false);
    expect(draftReady(draft({ units: [], all_people: true }))).toBe(true);
    expect(draftReady(draft())).toBe(true);
  });
  it('refuses more units than the engine takes', () => {
    expect(draftReady(draft({ units: Array.from({ length: 51 }, (_, i) => `u${i}`) }))).toBe(false);
  });
});

describe('actsFor', () => {
  it('says everyone, a few units, or how many more', () => {
    expect(actsFor({ all_people: true, include_inside: false })).toBe('Everyone in the organization');
    expect(actsFor({ all_people: false, units: ['Finance'], include_inside: true })).toBe('Finance, and units inside');
    expect(actsFor({ all_people: false, units: ['a', 'b', 'c', 'd', 'e'], include_inside: false })).toBe('a, b, c and 2 more');
    expect(actsFor({ all_people: false, units: [], include_inside: false })).toBe('Nobody');
  });
});

describe('appCan', () => {
  it('always sees tasks, and says what else it may do', () => {
    expect(appCan({ can_claim: false, can_complete: false })).toEqual(['See tasks']);
    expect(appCan({ can_claim: true, can_complete: true })).toEqual(['See tasks', 'Claim and release', 'Complete']);
  });
});
