import type { Away } from './participantImport';

/** The longest note the engine keeps with a leave. */
export const AWAY_NOTE_LIMIT = 500;

/** What the away dialog holds: the first day away, the day they are back, and a note. */
export interface AwayDraft {
  from: Date | null;
  back: Date | null;
  note: string;
}

const startOfDay = (day: Date) => new Date(day.getFullYear(), day.getMonth(), day.getDate());

/**
 * What is wrong with a leave, or null when it can be saved. The day back is
 * the first day they work again, so it must come after the first day away and
 * after today.
 */
export function awayProblem(draft: AwayDraft, now: Date = new Date()): string | null {
  if (!draft.back) return 'Pick the day they are back.';
  const back = startOfDay(draft.back);
  if (back.getTime() <= now.getTime()) return 'The day they are back has passed.';
  if (draft.from && startOfDay(draft.from).getTime() >= back.getTime()) {
    return 'The day they are back must come after the first day away.';
  }
  if ([...draft.note.trim()].length > AWAY_NOTE_LIMIT) return `Keep the note under ${AWAY_NOTE_LIMIT} characters.`;
  return null;
}

/** The leave to send: from the start of the first day away until the start of the day they are back. */
export function awayToSend(draft: AwayDraft): Away | null {
  if (!draft.back) return null;
  const away: Away = { until: startOfDay(draft.back).toISOString() };
  if (draft.from) away.from = startOfDay(draft.from).toISOString();
  const note = draft.note.trim();
  if (note) away.note = note;
  return away;
}

/** A draft from a leave already set, so the dialog opens on it. */
export function awayDraftOf(away: Away | undefined): AwayDraft {
  if (!away) return { from: null, back: null, note: '' };
  return {
    from: away.from ? new Date(away.from) : null,
    back: new Date(away.until),
    note: away.note ?? '',
  };
}

/** How a leave reads in the list: "Away until 3 Mar" or "Away from 1 Mar". */
export function awayLabel(away: Away, now: Date = new Date()): string {
  const day = (value: string) => new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  const from = away.from ? Date.parse(away.from) : Number.NaN;
  if (!Number.isNaN(from) && from > now.getTime()) return `Away from ${day(away.from ?? '')}`;
  return `Away until ${day(away.until)}`;
}
