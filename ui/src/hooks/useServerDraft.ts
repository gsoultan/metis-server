/**
 * Keeps the designer's canvas saved as a draft on the server.
 *
 * Saves on its own a couple of seconds after the canvas stops changing, and
 * at once when asked (the Save button, Ctrl/Cmd-S). A save names the revision
 * the canvas was opened at, so a colleague's save in between is reported as a
 * conflict rather than overwritten; once that happens saving stops until the
 * page is reloaded, because carrying on would only fail again.
 *
 * The draft is opened with the process: for a deployed process, the draft of
 * its key if there is one, over the deployed version; for a process never
 * deployed, the draft the address names.
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';

import { fromDraftCanvas, nextDraftAction, toDraftCanvas, type SaveState } from '../domain/draftSaving';
import { deleteDraft, getDraft, saveDraft, type Draft } from '../services/domains/definitionDraftService';
import { errorMessage } from '../services/shared/errors';
import { RequestError } from '../services/shared/rest';

/** How long the canvas has to sit still before it is saved on its own. */
const AUTOSAVE_DELAY_MS = 2000;

export const DRAFTS_QUERY_KEY = 'process-drafts';

/** The draft on the server, as far as this tab knows it. */
interface Remote {
  key: string;
  revision: number;
  print: string;
}

interface UseServerDraftParams {
  projectId: string | null;
  /** Off over a run, which is never edited. */
  enabled: boolean;
  /** The key whose draft to open, once it is known; null for a new process. */
  openKey: string | null;
  processName: string;
  processKey: string;
  nodes: unknown[];
  edges: unknown[];
  /** The canvas's fingerprint, and the deployed version's (null if none). */
  print: string;
  baselinePrint: string | null;
  /** Puts an opened draft on the canvas. */
  apply: (canvas: { nodes: unknown[]; edges: unknown[] }, name: string, key: string) => void;
  /** Keeps a copy in this browser when the server does not take a save. */
  keepInBrowser: () => boolean;
  /** Told the key a draft now lives under, so the address can name it. */
  onSavedUnder?: (key: string) => void;
}

export function useServerDraft({
  projectId,
  enabled,
  openKey,
  processName,
  processKey,
  nodes,
  edges,
  print,
  baselinePrint,
  apply,
  keepInBrowser,
  onSavedUnder,
}: UseServerDraftParams) {
  const queryClient = useQueryClient();
  const [remote, setRemote] = useState<Remote | null>(null);
  const [state, setState] = useState<SaveState>({ kind: 'nothing' });
  // Opened is set once whatever draft there is has been put on the canvas;
  // nothing is saved before, or the deployed version would be saved over it.
  const [opened, setOpened] = useState(false);
  const [openedPrint, setOpenedPrint] = useState<string | null>(null);

  const opening = useQuery({
    queryKey: [DRAFTS_QUERY_KEY, projectId, 'one', openKey],
    queryFn: async ({ signal }): Promise<Draft | null> => {
      try {
        return await getDraft(projectId as string, openKey as string, signal);
      } catch (error) {
        if (error instanceof RequestError && error.status === 404) return null;
        throw error;
      }
    },
    enabled: enabled && projectId !== null && openKey !== null && !opened,
    staleTime: Infinity,
    retry: false,
  });

  // Puts the draft on the canvas once. Server data seeding editable state,
  // which is what an effect is for here: a refetch must not replace the
  // canvas somebody is drawing on.
  useEffect(() => {
    if (!enabled || opened) return;
    if (projectId === null) return;
    if (openKey !== null && opening.isPending) return;
    const draft = opening.data ?? null;
    const canvas = draft ? fromDraftCanvas(draft.content) : null;
    if (draft && canvas) {
      apply(canvas, draft.name, draft.process_key);
      setRemote({ key: draft.process_key, revision: draft.revision, print: '' });
      setState({ kind: 'saved', at: new Date(draft.updated_at) });
    }
    setOpened(true);
  }, [apply, enabled, openKey, opened, opening.data, opening.isPending, projectId]);

  // The applied draft's fingerprint is only known after it has rendered, so
  // it is taken on the first render after opening rather than computed.
  useEffect(() => {
    if (!opened || openedPrint !== null) return;
    setOpenedPrint(print);
    setRemote((current) => (current && current.print === '' ? { ...current, print } : current));
  }, [opened, openedPrint, print]);

  const inFlight = useRef(false);
  const latest = useRef({ processName, processKey, nodes, edges, print, remote });
  latest.current = { processName, processKey, nodes, edges, print, remote };

  const refreshLists = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: [DRAFTS_QUERY_KEY, projectId, 'list'] });
  }, [projectId, queryClient]);

  const failed = useCallback(
    (error: unknown) => {
      if (error instanceof RequestError && error.status === 409) {
        setState({ kind: 'conflict', reason: `${errorMessage(error)}` });
        return;
      }
      setState({ kind: 'failed', reason: errorMessage(error), keptInBrowser: keepInBrowser() });
    },
    [keepInBrowser],
  );

  /** Saves the canvas now, unless a save is already on its way. */
  const save = useCallback(async () => {
    if (projectId === null || inFlight.current) return;
    const snapshot = latest.current;
    inFlight.current = true;
    setState({ kind: 'saving' });
    try {
      const moving = snapshot.remote !== null && snapshot.remote.key !== snapshot.processKey;
      const saved = await saveDraft(projectId, snapshot.processKey, {
        name: snapshot.processName,
        revision: moving ? 0 : (snapshot.remote?.revision ?? 0),
        content: toDraftCanvas(snapshot.nodes, snapshot.edges),
      });
      if (moving && snapshot.remote) {
        // The reference changed, so the draft moved with it. The old one
        // goes only at the revision this tab saved.
        await deleteDraft(projectId, snapshot.remote.key, snapshot.remote.revision).catch(() => undefined);
      }
      setRemote({ key: saved.process_key, revision: saved.revision, print: snapshot.print });
      setState(
        latest.current.print === snapshot.print ? { kind: 'saved', at: new Date(saved.updated_at) } : { kind: 'unsaved' },
      );
      onSavedUnder?.(saved.process_key);
      refreshLists();
    } catch (error) {
      failed(error);
    } finally {
      inFlight.current = false;
    }
  }, [failed, onSavedUnder, projectId, refreshLists]);

  /** Throws the draft away: after a deploy, or when the canvas is back to what is live. */
  const discard = useCallback(async () => {
    const current = latest.current.remote;
    if (projectId === null || current === null || inFlight.current) return;
    inFlight.current = true;
    try {
      await deleteDraft(projectId, current.key, current.revision);
      setRemote(null);
      setState({ kind: 'nothing' });
      refreshLists();
    } catch (error) {
      failed(error);
    } finally {
      inFlight.current = false;
    }
  }, [failed, projectId, refreshLists]);

  const action = nextDraftAction({
    print,
    savedPrint: remote?.print ?? null,
    baselinePrint,
    hasDraft: remote !== null,
    empty: nodes.length === 0,
  });
  const settled = enabled && opened && openedPrint !== null && state.kind !== 'conflict';

  // The canvas changed: say so at once, and save once it has sat still.
  useEffect(() => {
    if (!settled || action === 'none') return;
    if (action === 'save' && state.kind !== 'saving' && state.kind !== 'unsaved' && state.kind !== 'failed') {
      setState({ kind: 'unsaved' });
    }
    const timer = setTimeout(() => void (action === 'save' ? save() : discard()), AUTOSAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [action, discard, print, save, settled, state.kind]);

  // Back to what is deployed, with no draft to discard: nothing to say.
  useEffect(() => {
    if (settled && action === 'none' && remote === null && state.kind === 'unsaved') {
      setState({ kind: 'nothing' });
    }
  }, [action, remote, settled, state.kind]);

  /** After a deploy: what was deployed is the canvas, so the draft goes. */
  const deployed = useCallback(async () => {
    if (latest.current.remote !== null) await discard();
    setState({ kind: 'nothing' });
  }, [discard]);

  return {
    state,
    /** The draft this canvas was opened from or last saved as, if any. */
    hasDraft: remote !== null,
    /** Whether the canvas holds a draft rather than the deployed version. */
    openedDraft: opening.data ?? null,
    ready: settled,
    saveNow: () => void save(),
    discardDraft: () => void discard(),
    deployed,
  };
}
