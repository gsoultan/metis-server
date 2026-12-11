/**
 * Processes being designed, saved on the server before they are deployed.
 *
 * One draft per process key in a project. A save names the revision it was
 * made from, and the server refuses one made from a revision somebody else has
 * saved past (409) instead of overwriting their work.
 */
import { requestJSON } from '../shared/rest';

/** A draft as the list shows it: no canvas. */
export interface DraftSummary {
  id: string;
  process_key: string;
  name: string;
  revision: number;
  saved_by: string;
  created_at: string;
  updated_at: string;
}

/** A draft as the designer opens it. */
export interface Draft extends DraftSummary {
  content?: unknown;
}

function draftsPath(projectId: string): string {
  return `/projects/${encodeURIComponent(projectId)}/process-drafts`;
}

function draftPath(projectId: string, processKey: string): string {
  return `${draftsPath(projectId)}/${encodeURIComponent(processKey)}`;
}

export async function listDrafts(projectId: string, signal?: AbortSignal): Promise<DraftSummary[]> {
  const reply = await requestJSON<{ drafts?: DraftSummary[] }>(draftsPath(projectId), { signal });
  return reply.drafts ?? [];
}

export async function getDraft(projectId: string, processKey: string, signal?: AbortSignal): Promise<Draft> {
  const reply = await requestJSON<{ draft: Draft }>(draftPath(projectId, processKey), { signal });
  return reply.draft;
}

/** Saves the canvas as the draft made from `revision`: 0 starts one. */
export async function saveDraft(
  projectId: string,
  processKey: string,
  body: { name: string; revision: number; content: unknown },
): Promise<DraftSummary> {
  const reply = await requestJSON<{ draft: DraftSummary }>(draftPath(projectId, processKey), { method: 'PUT', body });
  return reply.draft;
}

/** Discards a draft; with a revision, only if nobody has saved past it. */
export async function deleteDraft(projectId: string, processKey: string, revision?: number): Promise<void> {
  const query = revision === undefined ? '' : `?revision=${revision}`;
  await requestJSON(`${draftPath(projectId, processKey)}${query}`, { method: 'DELETE' });
}
