import { requestJSON } from "../shared/rest";
import { raiseIfRefused } from "../raise";
import type { PeopleScope, PeopleScopeImpact } from "../../domain/peopleScope";

const path = (projectId: string, dryRun = false) =>
  `/participants/scope?project_id=${encodeURIComponent(projectId)}${dryRun ? "&dry_run=true" : ""}`;

/** Which of the organization's people one project can give work to. */
export const peopleScopeService = {
  async get(projectId: string, signal?: AbortSignal): Promise<PeopleScope> {
    const data = await requestJSON<{ scope?: PeopleScope; err?: string }>(path(projectId), { signal });
    const scope = raiseIfRefused(data).scope;
    return { mode: scope?.mode ?? "everyone", groups: scope?.groups ?? [], people: scope?.people ?? [] };
  },

  /** Works out what the change does; with apply it also makes it. */
  async set(projectId: string, scope: PeopleScope, apply: boolean): Promise<PeopleScopeImpact> {
    const data = await requestJSON<PeopleScopeImpact & { err?: string }>(path(projectId, !apply), {
      method: "PUT",
      body: scope,
    });
    const impact = raiseIfRefused(data);
    return { ...impact, left_out: impact.left_out ?? [] };
  },
};
