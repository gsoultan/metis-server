/**
 * Saving the designer's work as a draft on the server.
 *
 * The designer used to keep unsaved work only in the browser that drew it, and
 * the header said "no unsaved changes" whenever the canvas matched the version
 * last deployed. Nothing reached the server until Deploy, so a process being
 * built never showed in the process list, and a colleague could not open it.
 *
 * The decisions live here, away from React, so they can be tested without a
 * DOM: what to do with the canvas as it stands, what the header says about it,
 * and how the canvas travels in a draft.
 */

/** Where the canvas stands with respect to the server. */
export type SaveState =
  /** Nothing to keep: an empty canvas, or one the same as what is deployed. */
  | { kind: 'nothing' }
  /** Changed since the last save; a save is on its way. */
  | { kind: 'unsaved' }
  | { kind: 'saving' }
  | { kind: 'saved'; at: Date }
  /** The server did not take it. A copy may still be kept in this browser. */
  | { kind: 'failed'; reason: string; keptInBrowser: boolean }
  /** Somebody else saved this draft since it was opened. Saving stops. */
  | { kind: 'conflict'; reason: string };

/** What to do with the canvas as it stands. */
export type DraftAction = 'none' | 'save' | 'discard';

/**
 * Decides whether the canvas needs saving.
 *
 * `print` is the canvas's fingerprint, `savedPrint` the draft's on the server
 * (null when there is none) and `baselinePrint` the deployed version's (null
 * when nothing is deployed). Undoing back to the deployed version discards the
 * draft rather than saving a copy of what is live, so the process list stops
 * saying it has changes.
 */
export function nextDraftAction(input: {
  print: string;
  savedPrint: string | null;
  baselinePrint: string | null;
  hasDraft: boolean;
  empty: boolean;
}): DraftAction {
  const { print, savedPrint, baselinePrint, hasDraft, empty } = input;
  if (empty) return 'none';
  if (print === baselinePrint) return hasDraft ? 'discard' : 'none';
  if (print === savedPrint) return 'none';
  return 'save';
}

/** The header's line about the canvas, and how loudly to say it. */
export function saveStatus(
  state: SaveState,
  deployedVersion: number | null,
  timeOf: (at: Date) => string = shortTime,
): { text: string; tone: 'quiet' | 'warning' | 'error' } {
  const live = deployedVersion ? `version ${deployedVersion} is live` : 'not deployed yet';
  switch (state.kind) {
    case 'nothing':
      return {
        text: deployedVersion ? `Version ${deployedVersion} is live · no changes since` : 'Add a step to start a draft',
        tone: 'quiet',
      };
    case 'unsaved':
      return { text: `Unsaved changes · ${live}`, tone: 'quiet' };
    case 'saving':
      return { text: `Saving draft… · ${live}`, tone: 'quiet' };
    case 'saved':
      return { text: `Draft saved at ${timeOf(state.at)} · ${live}`, tone: 'quiet' };
    case 'failed':
      return {
        text: `Not saved: ${state.reason}${state.keptInBrowser ? ' A copy is kept in this browser.' : ''}`,
        tone: 'error',
      };
    case 'conflict':
      return { text: state.reason, tone: 'warning' };
  }
}

/** Whether there is anything Save would do now. */
export function canSaveNow(state: SaveState): boolean {
  return state.kind === 'unsaved' || state.kind === 'failed';
}

function shortTime(at: Date): string {
  return at.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

/** The canvas as a draft carries it. Versioned so it can grow. */
export interface DraftCanvas {
  format: 1;
  nodes: unknown[];
  edges: unknown[];
}

export function toDraftCanvas(nodes: unknown[], edges: unknown[]): DraftCanvas {
  return { format: 1, nodes, edges };
}

/**
 * Reads a draft's canvas, tolerating anything that is not one: a draft is
 * read back from the server, but anybody who may design can write one through
 * the API, and a malformed one must open as "no draft" rather than throw.
 */
export function fromDraftCanvas(content: unknown): { nodes: unknown[]; edges: unknown[] } | null {
  if (typeof content !== 'object' || content === null) return null;
  const canvas = content as Partial<DraftCanvas>;
  if (!Array.isArray(canvas.nodes) || !Array.isArray(canvas.edges)) return null;
  return { nodes: canvas.nodes, edges: canvas.edges };
}

/** The list's view of the drafts: which change a deployed process, and which are new. */
export function draftsForList<T extends { process_key: string }>(
  drafts: T[],
  deployedKeys: Iterable<string>,
): { byKey: Map<string, T>; notDeployed: T[] } {
  const deployed = new Set(deployedKeys);
  const byKey = new Map<string, T>();
  const notDeployed: T[] = [];
  for (const draft of drafts) {
    byKey.set(draft.process_key, draft);
    if (!deployed.has(draft.process_key)) notDeployed.push(draft);
  }
  return { byKey, notDeployed };
}
