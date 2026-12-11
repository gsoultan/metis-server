import { describe, expect, it } from 'bun:test';

import { canSaveNow, draftsForList, fromDraftCanvas, nextDraftAction, saveStatus, toDraftCanvas } from './draftSaving';

const at = new Date('2026-12-11T14:32:00Z');
const time = () => '14:32';

describe('whether the canvas needs saving', () => {
  const base = { print: 'b', savedPrint: null, baselinePrint: 'a', hasDraft: false, empty: false };

  it('saves a canvas that differs from what is deployed and from the draft', () => {
    expect(nextDraftAction(base)).toBe('save');
    expect(nextDraftAction({ ...base, baselinePrint: null })).toBe('save');
  });

  it('does nothing when the draft already holds the canvas', () => {
    expect(nextDraftAction({ ...base, savedPrint: 'b', hasDraft: true })).toBe('none');
  });

  it('does not save an empty canvas or one that is what is deployed', () => {
    expect(nextDraftAction({ ...base, empty: true })).toBe('none');
    expect(nextDraftAction({ ...base, print: 'a' })).toBe('none');
  });

  it('discards the draft once the canvas is back to what is deployed', () => {
    expect(nextDraftAction({ ...base, print: 'a', savedPrint: 'b', hasDraft: true })).toBe('discard');
  });
});

describe('what the header says', () => {
  it('never claims a save that did not happen', () => {
    expect(saveStatus({ kind: 'unsaved' }, 2).text).toBe('Unsaved changes · version 2 is live');
    expect(saveStatus({ kind: 'saving' }, null).text).toBe('Saving draft… · not deployed yet');
    expect(saveStatus({ kind: 'saved', at }, 2, time).text).toBe('Draft saved at 14:32 · version 2 is live');
    expect(saveStatus({ kind: 'saved', at }, null, time).text).toBe('Draft saved at 14:32 · not deployed yet');
  });

  it('says what is live when nothing has changed', () => {
    expect(saveStatus({ kind: 'nothing' }, 3).text).toBe('Version 3 is live · no changes since');
    expect(saveStatus({ kind: 'nothing' }, null).text).toBe('Add a step to start a draft');
  });

  it('says plainly when the server did not take it', () => {
    const failed = saveStatus({ kind: 'failed', reason: 'Metis can\'t be reached.', keptInBrowser: true }, 2);
    expect(failed.tone).toBe('error');
    expect(failed.text).toBe("Not saved: Metis can't be reached. A copy is kept in this browser.");
    expect(saveStatus({ kind: 'conflict', reason: 'Ana saved this draft' }, 2)).toEqual({
      text: 'Ana saved this draft',
      tone: 'warning',
    });
  });
});

describe('when Save has something to do', () => {
  it('is only for changes not yet on the server', () => {
    expect(canSaveNow({ kind: 'unsaved' })).toBe(true);
    expect(canSaveNow({ kind: 'failed', reason: 'x', keptInBrowser: false })).toBe(true);
    expect(canSaveNow({ kind: 'saved', at })).toBe(false);
    expect(canSaveNow({ kind: 'saving' })).toBe(false);
    expect(canSaveNow({ kind: 'conflict', reason: 'x' })).toBe(false);
    expect(canSaveNow({ kind: 'nothing' })).toBe(false);
  });
});

describe('the canvas in a draft', () => {
  it('reads back what it wrote', () => {
    const canvas = fromDraftCanvas(JSON.parse(JSON.stringify(toDraftCanvas([{ id: 'n1' }], [{ id: 'f1' }]))));
    expect(canvas?.nodes).toEqual([{ id: 'n1' }]);
    expect(canvas?.edges).toEqual([{ id: 'f1' }]);
  });

  it('reads anything else as no canvas', () => {
    for (const content of [null, 'text', 3, [], {}, { nodes: [] }, { nodes: 'x', edges: [] }]) {
      expect(fromDraftCanvas(content)).toBeNull();
    }
  });
});

describe('drafts in the process list', () => {
  it('puts a draft beside the process it changes, and lists the rest as new', () => {
    const drafts = [{ process_key: 'expense' }, { process_key: 'purchase' }];
    const { byKey, notDeployed } = draftsForList(drafts, ['expense', 'leave']);
    expect(byKey.get('expense')).toBe(drafts[0]);
    expect(notDeployed).toEqual([{ process_key: 'purchase' }]);
  });
});
