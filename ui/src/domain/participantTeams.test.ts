import { describe, expect, it, test } from 'bun:test';

import { newTeams, teamsChanged, teamsLeft, teamsSavedMessage, teamsToSave, teamWorkMessage } from './participantTeams';

describe('teamsToSave', () => {
  test('trims, drops blanks and repeats, and sorts', () => {
    expect(teamsToSave([' finance ', 'approvers', '', 'finance'])).toEqual(['approvers', 'finance']);
  });
});

describe('teamsChanged', () => {
  test('ignores order and spacing', () => {
    expect(teamsChanged(['finance', 'approvers'], ['approvers', ' finance'])).toBe(false);
  });
  test('sees a team added or taken away', () => {
    expect(teamsChanged(['finance'], ['finance', 'approvers'])).toBe(true);
    expect(teamsChanged(['finance'], [])).toBe(true);
  });
});

describe('newTeams', () => {
  test('names only the teams the project does not have', () => {
    expect(newTeams(['finance', 'night-shift'], ['approvers', 'finance'])).toEqual(['night-shift']);
  });
});

describe('teamsSavedMessage', () => {
  test('says where the person is and what was created', () => {
    expect(teamsSavedMessage('Rina', ['finance', 'night-shift'], 1)).toBe(
      'Rina is in finance, night-shift. 1 new team was created.',
    );
    expect(teamsSavedMessage('Rina', [], 0)).toBe('Rina is in no team now.');
  });
});

describe('leaving a team', () => {
  it('names the teams left out, whatever their case', () => {
    expect(teamsLeft(['HR', 'Finance', 'Ops'], ['finance'])).toEqual(['HR', 'Ops']);
    expect(teamsLeft(['HR'], ['HR', 'Ops'])).toEqual([]);
  });

  it('says what moved', () => {
    expect(teamWorkMessage(undefined)).toBe('');
    expect(teamWorkMessage({ moved: 1 })).toBe('1 task moved.');
    expect(teamWorkMessage({ moved: 2, kept: [{}] })).toBe('2 tasks moved. 1 could not move and stays with them.');
  });
});
