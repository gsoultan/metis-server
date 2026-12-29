import { describe, expect, test } from 'bun:test';

import {
  groupAndBelow,
  groupPath,
  groupTree,
  initials,
  isHead,
  kindColour,
  linkSentence,
  membersBelow,
  shareEndingMessage,
  type OrganizationGroup,
} from './organizationPeople';

const group = (id: string, name: string, parent_id?: string, members = 0): OrganizationGroup => ({
  id,
  name,
  parent_id,
  members,
});

const groups = [
  group('fa', 'Finance & Admin', undefined, 1),
  group('fin', 'Finance', 'fa', 1),
  group('ap', 'Accounts payable', 'fin', 2),
  group('pay', 'Payroll', 'fin', 1),
  group('ops', 'Operations', undefined, 1),
];

describe('initials', () => {
  test('takes the first letter of two words, or the first two letters', () => {
    expect(initials({ username: 'rina', display_name: 'Rina Wati' })).toBe('RW');
    expect(initials({ username: 'agus' })).toBe('AG');
    expect(initials({ username: 'joko.santoso' })).toBe('JS');
  });
});

describe('kindColour', () => {
  test('gives the common kinds a colour each and the rest grey', () => {
    expect(kindColour('Division')).toBe('grape');
    expect(kindColour('department')).toBe('indigo');
    expect(kindColour('Team')).toBe('teal');
    expect(kindColour('Committee')).toBe('gray');
    expect(kindColour(undefined)).toBe('gray');
  });
});

describe('groupPath', () => {
  test('names the groups above, top first', () => {
    const byId = new Map(groups.map((g) => [g.id, g]));
    expect(groupPath(groups[2], byId)).toEqual(['Finance & Admin', 'Finance']);
    expect(groupPath(groups[0], byId)).toEqual([]);
  });
  test('stops at a loop', () => {
    const a = group('a', 'A', 'b');
    const b = group('b', 'B', 'a');
    expect(groupPath(a, new Map([['a', a], ['b', b]]))).toEqual(['B']);
  });
});

describe('groupTree', () => {
  test('nests groups under their parents, by name', () => {
    const tree = groupTree(groups);
    expect(tree.map((n) => n.group.name)).toEqual(['Finance & Admin', 'Operations']);
    expect(tree[0].children[0].children.map((n) => n.group.name)).toEqual(['Accounts payable', 'Payroll']);
  });
  test('puts an orphan or a loop at the top', () => {
    const tree = groupTree([group('x', 'X', 'missing'), group('a', 'A', 'b'), group('b', 'B', 'a')]);
    expect(tree.map((n) => n.group.name)).toEqual(['A', 'B', 'X']);
  });
});

describe('membersBelow', () => {
  test('adds the members of the groups inside', () => {
    expect(membersBelow(groupTree(groups)[0])).toBe(5);
  });
});

describe('groupAndBelow', () => {
  test('is the group and everything inside it', () => {
    expect([...groupAndBelow('fin', groups)].sort()).toEqual(['ap', 'fin', 'pay']);
  });
});

describe('isHead', () => {
  test('finds the person among the heads', () => {
    expect(isHead({ ...groups[0], heads: [{ id: 'p1', username: 'dewi' }] }, 'p1')).toBe(true);
    expect(isHead(groups[0], 'p1')).toBe(false);
  });
});

describe('shareEndingMessage', () => {
  test('says what the receiving organization loses', () => {
    expect(
      shareEndingMessage({
        share: {
          id: 's',
          person: { id: 'p', username: 'rina', display_name: 'Rina' },
          from: { id: 'a', name: 'Acme' },
          to: { id: 'b', name: 'Beta' },
          shared_by: 'admin',
          shared_at: '2026-12-01T00:00:00Z',
        },
        groups: 2,
        projects: 1,
        applied: false,
      }),
    ).toBe('Rina leaves 2 groups and 1 project of Beta, and stops getting work from Beta. Acme keeps everything of its own.');
  });
});

describe('how a shared person was linked', () => {
  const day = (iso: string) => iso.slice(0, 10);

  test('says who linked them, when and through which import', () => {
    expect(linkSentence({ external_id: 'GX-0204', linked_at: '2026-12-27T10:00:00Z', linked_by: 'admin', linked_via: 'import (csv)' }, day)).toBe(
      'Linked by admin on 2026-12-27, through import (csv).',
    );
    expect(linkSentence({ email: 'b@globex.test', linked_at: '2026-12-27T10:00:00Z' }, day)).toBe('Linked on 2026-12-27.');
  });

  test('says when nothing is recorded yet, or only from before Metis kept who', () => {
    expect(linkSentence(undefined, day)).toStartWith('Not linked yet.');
    expect(linkSentence({}, day)).toStartWith('Not linked yet.');
    expect(linkSentence({ external_id: 'GX-0204' }, day)).toBe('Linked by an import before Metis recorded who linked them.');
  });
});
