import { describe, expect, it } from 'bun:test';

import { awayDraftOf, awayProblem, awayToSend } from './participantAway';

const now = new Date(2026, 2, 1, 9);

describe('a leave', () => {
  it('needs a day back that is still to come and after the first day away', () => {
    expect(awayProblem({ from: null, back: null, note: '' }, now)).toBe('Pick the day they are back.');
    expect(awayProblem({ from: null, back: new Date(2026, 1, 20), note: '' }, now)).toBe('The day they are back has passed.');
    expect(awayProblem({ from: new Date(2026, 2, 10), back: new Date(2026, 2, 5), note: '' }, now)).toBe(
      'The day they are back must come after the first day away.',
    );
    expect(awayProblem({ from: new Date(2026, 2, 3), back: new Date(2026, 2, 10), note: '' }, now)).toBeNull();
    expect(awayProblem({ from: null, back: new Date(2026, 2, 10), note: 'x'.repeat(501) }, now)).not.toBeNull();
  });

  it('is sent from the start of the first day to the start of the day back', () => {
    const sent = awayToSend({ from: new Date(2026, 2, 3, 15), back: new Date(2026, 2, 10, 8), note: ' Leave ' });
    expect(sent).toEqual({
      from: new Date(2026, 2, 3).toISOString(),
      until: new Date(2026, 2, 10).toISOString(),
      note: 'Leave',
    });
    expect(awayToSend({ from: null, back: new Date(2026, 2, 10), note: '' })).toEqual({
      until: new Date(2026, 2, 10).toISOString(),
    });
  });

  it('opens on the leave already set', () => {
    const until = new Date(2026, 2, 10).toISOString();
    expect(awayDraftOf({ until, note: 'Leave' })).toEqual({ from: null, back: new Date(until), note: 'Leave' });
    expect(awayDraftOf(undefined)).toEqual({ from: null, back: null, note: '' });
  });
});
