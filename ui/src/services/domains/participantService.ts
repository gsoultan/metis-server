import { API_BASE_URL } from "../shared/config";
import { getAuthHeaders, getAuthToken } from "../shared/auth";
import { statusMessage } from "../shared/errors";
import { RequestError, requestJSON } from "../shared/rest";
import { reportSessionRefused } from "../shared/sessionRefusal";
import { raiseIfRefused } from "../raise";
import type { Away, ImportSummary, Participant } from "../../domain/participantImport";
import type { ImportCheck } from "../../domain/peopleImportCheck";
import type { MatchOutcome, PeopleMatch, PersonField } from "../../domain/personFields";
import type { PersonDevice } from "./peopleService";

interface ListParticipantsResponse {
  participants?: Participant[];
  /** Present when a page was asked for, from an engine that pages the directory. */
  page?: { total: number; page: number; page_size: number; has_more: boolean };
  err?: string;
}

/** One page of the directory: which page, how many per page, and a search. */
export interface ParticipantsPageQuery {
  page: number;
  pageSize: number;
  search: string;
}

/** A project's People group, as the server lists it. */
export interface ParticipantGroup {
  id: string;
  name: string;
  description?: string;
}

interface ListParticipantGroupsResponse {
  groups?: ParticipantGroup[];
  err?: string;
}

interface ImportParticipantsResponse extends ImportSummary {
  err?: string;
}

interface CheckParticipantImportResponse extends ImportCheck {
  err?: string;
}

/**
 * Sends a directory to the import or the check.
 *
 * A file goes as multipart, with the mapping as a JSON field beside it; the
 * other sources go as JSON. Not requestJSON for the file: it sets a JSON
 * content type, and multipart needs the browser to set its own boundary.
 */
async function sendDirectory<T extends { err?: string }>(
  path: string,
  projectId: string,
  source: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<T> {
  if (source.kind !== "csv" || !(source.file instanceof File)) {
    return requestJSON<T>(path, { method: "POST", body: { project_id: projectId, ...source }, signal });
  }
  const form = new FormData();
  form.append("project_id", projectId);
  form.append("file", source.file);
  if (source.mapping && Object.keys(source.mapping).length > 0) {
    form.append("mapping", JSON.stringify(source.mapping));
  }
  if (source.move_open_tasks === true) form.append("move_open_tasks", "true");
  if (Array.isArray(source.confirmations) && source.confirmations.length > 0) {
    form.append("confirmations", JSON.stringify(source.confirmations));
  }
  const token = getAuthToken();
  const response = await fetch(`${API_BASE_URL}${path}`, { method: "POST", headers: getAuthHeaders(), body: form, signal });
  if (response.status === 401) reportSessionRefused(token);
  const body = (await response.json().catch(() => ({}))) as T;
  if (!response.ok) {
    throw new RequestError(body.err || statusMessage(response.status), response.status);
  }
  return body;
}

/**
 * What a field save sends. Visibility only when it is being changed: left
 * out, the field keeps its own, and only an administrator may change it.
 */
function personFieldBody(field: PersonField) {
  return {
    label: field.label,
    kind: field.kind,
    options: field.options ?? [],
    position: field.position ?? 0,
    ...(field.visibility ? { visibility: field.visibility } : {}),
  };
}

function organizationFieldPath(organizationId: string, key?: string) {
  const base = `/organizations/${encodeURIComponent(organizationId)}/person-fields`;
  return key ? `${base}/${encodeURIComponent(key)}` : base;
}

interface RemoveParticipantResponse {
  err?: string;
}

export const participantService = {
  /**
   * A project's participants, alphabetically. `limit` asks for at most that
   * many: one answers whether the project has anybody without downloading its
   * directory.
   */
  async listParticipants(projectId: string, signal?: AbortSignal, options: { limit?: number } = {}) {
    const limit = options.limit ? `&limit=${options.limit}` : "";
    const response = await requestJSON<ListParticipantsResponse>(
      `/participants?project_id=${encodeURIComponent(projectId)}${limit}`,
      { method: "GET", signal },
    );
    return { participants: response.participants ?? [], err: response.err };
  },

  /**
   * One page of a project's People, alphabetically by username, searched on
   * the server by username, display name and email.
   *
   * `pageInfo` is the window the server served, after clamping, so the
   * controls show what came back rather than what was asked for. An engine
   * that does not page the directory answers everybody and no page; the
   * caller then has the whole list to search itself.
   */
  async listParticipantsPage(projectId: string, query: ParticipantsPageQuery, signal?: AbortSignal) {
    const params = new URLSearchParams({
      project_id: projectId,
      page: String(query.page),
      page_size: String(query.pageSize),
    });
    if (query.search) params.set("q", query.search);
    const response = await requestJSON<ListParticipantsResponse>(`/participants?${params}`, { method: "GET", signal });
    return {
      participants: response.participants ?? [],
      err: response.err,
      pageInfo: response.page
        ? {
            total: response.page.total,
            page: response.page.page,
            pageSize: response.page.page_size,
            hasMore: response.page.has_more,
          }
        : undefined,
    };
  },

  /** A project's People groups, by name: the teams a step can offer its task to. */
  async listParticipantGroups(projectId: string, signal?: AbortSignal) {
    const response = await requestJSON<ListParticipantGroupsResponse>(
      `/participant-groups?project_id=${encodeURIComponent(projectId)}`,
      { method: "GET", signal },
    );
    return { groups: response.groups ?? [], err: response.err };
  },

  /**
   * Imports a directory.
   *
   * A file goes as multipart because it is a file; an endpoint or a query goes
   * as JSON. One method rather than three, because the caller is answering one
   * question — where does this list come from — and the reply is the same
   * summary either way.
   */
  async importParticipants(projectId: string, source: Record<string, unknown>, signal?: AbortSignal) {
    const body = await sendDirectory<ImportParticipantsResponse>("/participants/import", projectId, source, signal);
    return raiseIfRefused(body) as ImportSummary;
  },

  /**
   * Reads a directory and says what importing it would do, writing nothing.
   *
   * The same body as an import, so what was checked is what gets imported.
   */
  async checkParticipantImport(projectId: string, source: Record<string, unknown>, signal?: AbortSignal) {
    const body = await sendDirectory<CheckParticipantImportResponse>("/participants/import/check", projectId, source, signal);
    return raiseIfRefused(body) as ImportCheck;
  },

  /**
   * Takes somebody out of a project's directory.
   *
   * The project goes with the id rather than being inferred from it, because the
   * server checks the two agree — an id on its own would let somebody who
   * manages one project's directory remove a person from another's.
   */
  async removeParticipant(projectId: string, id: string, signal?: AbortSignal) {
    const response = await requestJSON<RemoveParticipantResponse>(
      `/participants/${encodeURIComponent(id)}?project_id=${encodeURIComponent(projectId)}`,
      { method: "DELETE", signal },
    );
    return { err: raiseIfRefused(response).err };
  },

  /**
   * Makes a person's teams exactly the ones named. Teams left out are left;
   * teams the project does not have yet are created.
   */
  async setParticipantTeams(projectId: string, id: string, teams: string[], signal?: AbortSignal, work?: HeldWork) {
    const response = await requestJSON<{ groups?: string[]; created?: number; team_work?: ActivationResult; err?: string }>(
      `/participants/${encodeURIComponent(id)}/groups?project_id=${encodeURIComponent(projectId)}`,
      { method: "PUT", body: work && work.do !== "keep" ? { groups: teams, work } : { groups: teams }, signal },
    );
    raiseIfRefused(response);
    return { groups: response.groups ?? [], created: response.created ?? 0, teamWork: response.team_work };
  },

  /** Marks a person away until a time, or back with away null. Their tasks stay where they are. */
  async setParticipantAway(projectId: string, id: string, away: Away | null, signal?: AbortSignal) {
    const response = await requestJSON<{ err?: string }>(
      `/participants/${encodeURIComponent(id)}/away?project_id=${encodeURIComponent(projectId)}`,
      { method: "PUT", body: { away }, signal },
    );
    raiseIfRefused(response);
  },

  /** The people above a person, by a field that names a person, to the top. */
  async listManagers(projectId: string, id: string, field = "reports_to", signal?: AbortSignal): Promise<PeopleChain> {
    const response = await requestJSON<PeopleChain & { err?: string }>(
      `/participants/${encodeURIComponent(id)}/managers?project_id=${encodeURIComponent(projectId)}&field=${encodeURIComponent(field)}`,
      { signal },
    );
    raiseIfRefused(response);
    return { field: response.field ?? field, people: response.people ?? [], ends: response.ends };
  },

  /** The people below a person: one level, or every level with depth "all". */
  async listReports(projectId: string, id: string, depth: number | "all" = 1, field = "reports_to", signal?: AbortSignal): Promise<PeopleChain> {
    const response = await requestJSON<PeopleChain & { err?: string }>(
      `/participants/${encodeURIComponent(id)}/reports?project_id=${encodeURIComponent(projectId)}&field=${encodeURIComponent(field)}&depth=${depth}`,
      { signal },
    );
    raiseIfRefused(response);
    return { field: response.field ?? field, people: response.people ?? [], ends: response.ends };
  },

  /** Who a step's rules would offer it to for a request by starter with variables. Nothing is offered. */
  async previewPeopleMatch(
    projectId: string,
    match: PeopleMatch,
    starter: string,
    variables: Record<string, unknown>,
    signal?: AbortSignal,
  ): Promise<MatchOutcome> {
    const response = await requestJSON<{ outcome?: MatchOutcome; err?: string }>(
      `/people-match/preview?project_id=${encodeURIComponent(projectId)}`,
      { method: "POST", body: { match, starter, variables }, signal },
    );
    return raiseIfRefused(response).outcome ?? {};
  },

  /** Offers an open task to whoever its step's rules find now. Anybody but its holder gives a reason. */
  async offerTaskAgain(taskId: string, reason: string, signal?: AbortSignal): Promise<MatchOutcome> {
    const response = await requestJSON<{ outcome?: MatchOutcome; err?: string }>(
      `/tasks/${encodeURIComponent(taskId)}/offer-again`,
      { method: "POST", body: { reason }, signal },
    );
    return raiseIfRefused(response).outcome ?? {};
  },

  /**
   * The facts this project's organization keeps about its people, in the
   * order they are shown. Every project of the organization shares them.
   */
  async listPersonFields(projectId: string, signal?: AbortSignal): Promise<PersonField[]> {
    const response = await requestJSON<{ fields?: PersonField[]; err?: string }>(
      `/person-fields?project_id=${encodeURIComponent(projectId)}`,
      { signal },
    );
    raiseIfRefused(response);
    return response.fields ?? [];
  },

  /** Defines the field its key names, or changes its label, kind or options. */
  async savePersonField(projectId: string, field: PersonField, signal?: AbortSignal): Promise<PersonField | undefined> {
    const response = await requestJSON<{ field?: PersonField; err?: string }>(
      `/person-fields/${encodeURIComponent(field.key)}?project_id=${encodeURIComponent(projectId)}`,
      {
        method: "PUT",
        body: personFieldBody(field),
        signal,
      },
    );
    raiseIfRefused(response);
    return response.field;
  },

  /** Takes a field away, with every person's value for it. */
  async deletePersonField(projectId: string, key: string, signal?: AbortSignal) {
    const response = await requestJSON<{ err?: string }>(
      `/person-fields/${encodeURIComponent(key)}?project_id=${encodeURIComponent(projectId)}`,
      { method: "DELETE", signal },
    );
    raiseIfRefused(response);
  },

  /** An organization's person fields, which all its projects share. */
  async listOrganizationPersonFields(organizationId: string, signal?: AbortSignal): Promise<PersonField[]> {
    const response = await requestJSON<{ fields?: PersonField[]; err?: string }>(
      organizationFieldPath(organizationId),
      { signal },
    );
    raiseIfRefused(response);
    return response.fields ?? [];
  },

  /** Defines one of the organization's fields, or changes it. */
  async saveOrganizationPersonField(
    organizationId: string,
    field: PersonField,
    signal?: AbortSignal,
  ): Promise<PersonField | undefined> {
    const response = await requestJSON<{ field?: PersonField; err?: string }>(
      organizationFieldPath(organizationId, field.key),
      { method: "PUT", body: personFieldBody(field), signal },
    );
    raiseIfRefused(response);
    return response.field;
  },

  /** Takes one of the organization's fields away, with every person's value for it. */
  async deleteOrganizationPersonField(organizationId: string, key: string, signal?: AbortSignal) {
    const response = await requestJSON<{ err?: string }>(
      organizationFieldPath(organizationId, key),
      { method: "DELETE", signal },
    );
    raiseIfRefused(response);
  },

  /**
   * Sets the values it names and leaves a person's others as they are. An
   * empty value clears one.
   */
  async setParticipantFields(projectId: string, id: string, fields: Record<string, string>, signal?: AbortSignal) {
    const response = await requestJSON<{ fields?: Record<string, string>; err?: string }>(
      `/participants/${encodeURIComponent(id)}/fields?project_id=${encodeURIComponent(projectId)}`,
      { method: "PUT", body: { fields }, signal },
    );
    raiseIfRefused(response);
    return response.fields ?? {};
  },

  /** Gives a person a password for the People login, ending their sessions. */
  async setParticipantPassword(projectId: string, id: string, password: string, signal?: AbortSignal) {
    const response = await requestJSON<{ err?: string }>(
      `/participants/${encodeURIComponent(id)}/password?project_id=${encodeURIComponent(projectId)}`,
      { method: "PUT", body: { password }, signal },
    );
    raiseIfRefused(response);
  },

  /** The names this project's work uses that its People lack. */
  async listDirectoryGaps(projectId: string, signal?: AbortSignal): Promise<DirectoryGap[]> {
    const response = await requestJSON<{ gaps?: DirectoryGap[]; err?: string }>(
      `/participants/gaps?project_id=${encodeURIComponent(projectId)}`,
      { signal },
    );
    return raiseIfRefused(response).gaps ?? [];
  },

  /** The project's open tasks nobody can act on, with why. */
  async listStrandedTasks(projectId: string, signal?: AbortSignal): Promise<StrandedTask[]> {
    const response = await requestJSON<{ tasks?: StrandedTask[]; err?: string }>(
      `/participants/stranded-tasks?project_id=${encodeURIComponent(projectId)}`,
      { signal },
    );
    return raiseIfRefused(response).tasks ?? [];
  },

  /** The open tasks a person holds, which deactivating them has to settle. */
  async listHeldTasks(projectId: string, id: string, signal?: AbortSignal): Promise<HeldTask[]> {
    const response = await requestJSON<{ tasks?: HeldTask[]; err?: string }>(
      `/participants/${encodeURIComponent(id)}/held-tasks?project_id=${encodeURIComponent(projectId)}`,
      { signal },
    );
    return raiseIfRefused(response).tasks ?? [];
  },

  /**
   * Deactivates or reactivates a person. Deactivating says what happens to the
   * tasks they hold; reactivating moves nothing back.
   */
  async setParticipantActive(
    projectId: string,
    id: string,
    active: boolean,
    work?: HeldWork,
    signal?: AbortSignal,
  ): Promise<ActivationResult> {
    const response = await requestJSON<{ result?: ActivationResult; err?: string }>(
      `/participants/${encodeURIComponent(id)}/active?project_id=${encodeURIComponent(projectId)}`,
      { method: "PUT", body: { active, work }, signal },
    );
    return raiseIfRefused(response).result ?? { moved: 0 };
  },

  /** How many push devices each person in the project has, by their id. */
  async deviceCounts(projectId: string, signal?: AbortSignal): Promise<Record<string, number>> {
    const response = await requestJSON<{ counts?: Record<string, number>; err?: string }>(
      `/participants/device-counts?project_id=${encodeURIComponent(projectId)}`,
      { signal },
    );
    return raiseIfRefused(response).counts ?? {};
  },

  /** One person's push devices. */
  async listParticipantDevices(projectId: string, id: string, signal?: AbortSignal): Promise<PersonDevice[]> {
    const response = await requestJSON<{ devices?: PersonDevice[]; err?: string }>(
      `/participants/${encodeURIComponent(id)}/devices?project_id=${encodeURIComponent(projectId)}`,
      { signal },
    );
    return raiseIfRefused(response).devices ?? [];
  },

  /** Removes a person's device, such as a phone they lost. */
  async removeParticipantDevice(projectId: string, id: string, deviceId: string): Promise<void> {
    const response = await requestJSON<{ err?: string }>(
      `/participants/${encodeURIComponent(id)}/devices/${encodeURIComponent(deviceId)}?project_id=${encodeURIComponent(projectId)}`,
      { method: "DELETE" },
    );
    raiseIfRefused(response);
  },

  /** The project's people, each with what in the project still needs them. */
  async listParticipantUses(projectId: string, signal?: AbortSignal): Promise<PersonUsage[]> {
    const response = await requestJSON<{ people?: PersonUsage[]; err?: string }>(
      `/participants/uses?project_id=${encodeURIComponent(projectId)}`,
      { signal },
    );
    return raiseIfRefused(response).people ?? [];
  },

  /**
   * Takes the named people out of the project's People if nothing needs them
   * now. The engine reads that again, so anybody needed since is kept.
   */
  async cleanUpParticipants(projectId: string, ids: string[], signal?: AbortSignal): Promise<PeopleCleanUp> {
    const response = await requestJSON<{ result?: PeopleCleanUp; err?: string }>("/participants/clean-up", {
      method: "POST",
      body: { project_id: projectId, ids },
      signal,
    });
    return raiseIfRefused(response).result ?? { removed: [] };
  },

  /** Adds the named gaps to the project's People, from the organization's Users and groups. */
  async fillDirectoryGaps(projectId: string, people: string[], groups: string[], signal?: AbortSignal): Promise<DirectoryGapImport> {
    const response = await requestJSON<{ result?: DirectoryGapImport; err?: string }>("/participants/gaps/fill", {
      method: "POST",
      body: { project_id: projectId, people, groups },
      signal,
    });
    return raiseIfRefused(response).result ?? { people: 0, groups: 0 };
  },
};

/** One thing in a project that still needs a person. */
export interface PersonUse {
  /** open_task, model, decision, person (somebody whose field names them) or run (unfinished, started by them). */
  kind: "open_task" | "model" | "decision" | "person" | "run";
  /** The model or decision key, or the other person's username. */
  name?: string;
  /** How many, for open tasks and runs. */
  count?: number;
}

/** One of a project's people and what still needs them; nothing means they can be cleaned up. */
export interface PersonUsage {
  id: string;
  username: string;
  display_name?: string;
  active: boolean;
  uses: PersonUse[];
}

/** Somebody a clean-up left in People, and why. */
export interface KeptPerson {
  id: string;
  username?: string;
  why: string;
  uses?: PersonUse[];
}

/** What a clean-up did. */
export interface PeopleCleanUp {
  removed: string[];
  kept?: KeptPerson[];
}

/** A name a project's work uses that its People directory does not have. */
export interface DirectoryGap {
  name: string;
  kind: "person" | "group";
  open_tasks: number;
  models?: string[];
  has_account?: boolean;
  display_name?: string;
  email?: string;
  has_platform_group?: boolean;
  members?: string[];
}

/** One name a stranded task uses, and why it can no longer act. */
export interface StrandedName {
  name: string;
  kind: "person" | "group";
  /** gone: nobody or no group of that name; inactive: a deactivated person; empty: a group nobody in it can act. */
  why: "gone" | "inactive" | "empty";
}

/** An open task nobody can act on. */
export interface StrandedTask {
  task_id: string;
  name: string;
  node_id?: string;
  instance_id?: string;
  since?: string;
  kind: "assignee_gone" | "assignee_inactive" | "no_candidate";
  assignee?: string;
  missing: StrandedName[];
}

/** What filling the gaps did. */
export interface DirectoryGapImport {
  people: number;
  groups: number;
  skipped?: { username?: string; reason: string }[];
}

/** What deactivating somebody does with the tasks they hold. */
export interface HeldWork {
  /**
   * keep: leave them (listed as stuck); release: back on offer; hand_over: to
   * one account; offer_again: to whoever each step's rules find now;
   * forward: offered to the people and units named.
   */
  do: "keep" | "release" | "hand_over" | "offer_again" | "forward";
  to?: string;
  /** Who the tasks are offered to, for forward: usernames, and unit names. */
  people?: string[];
  units?: string[];
  reason?: string;
}

/** An open task a person holds. */
export interface HeldTask {
  task_id: string;
  name: string;
  instance_id?: string;
  since?: string;
  /** Nobody holds it, and it is offered to this person alone: nobody else could take it. */
  offered_only?: boolean;
}

/** What changing whether somebody is active did. */
export interface ActivationResult {
  moved: number;
  kept?: (HeldTask & { why?: string })[];
}

/** One person in a reporting chain. */
export interface ChainPerson {
  username: string;
  display_name?: string;
  /** 1 is the direct manager, or a direct report. */
  level: number;
  active: boolean;
}

/** The people above or below somebody. */
export interface PeopleChain {
  field: string;
  people: ChainPerson[];
  /** Why the chain stops short, when it does. */
  ends?: string;
}
