import { describe, expect, test } from 'bun:test';

import { newTeams, teamsChanged, teamsSavedMessage, teamsToSave } from './participantTeams';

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
