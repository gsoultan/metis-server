import { RequestError, requestJSON } from "../shared/rest";
import { raiseIfRefused } from "../raise";

/** The person a People token signs in. */
export interface SignedInPerson {
  id: string;
  project_id: string;
  username: string;
  display_name?: string;
  email?: string;
}

/** A task as the People routes answer it. */
export interface PersonTask {
  id: string;
  name: string;
  description?: string;
  status: string;
  assignee?: { username: string };
  candidate_users?: { username: string }[];
  candidate_groups?: { id?: string; name: string }[];
  priority?: number;
  due_date?: string;
  form_definition?: string;
  variables?: Record<string, unknown>;
  created_at?: string;
}

/** A project that can give the person work, and how many of its tasks wait for them. */
export interface PersonProject {
  id: string;
  name: string;
  organization: { id: string; name: string };
  home?: boolean;
  open: number;
  /** Where that organization's mail to them goes. Absent from engines before it was added. */
  email?: string;
}

/** A position the person holds in a unit a task is offered to. */
export interface TaskPosition {
  group_id: string;
  group_name: string;
  /** The unit's label: Division, Committee, Board. */
  kind?: string;
  head?: boolean;
  title?: string;
}

/** Why a task is the person's: it names them, or it came through their positions. */
export interface TaskReason {
  by_name?: boolean;
  positions?: TaskPosition[];
}

/** One project's tasks, and why each is the person's, by task id. */
export interface PersonTaskList {
  tasks: PersonTask[];
  because: Record<string, TaskReason>;
}

/** A People session: the token, until when it is good, and whose it is. */
export interface PeopleSession {
  token: string;
  expires_at: string;
  person: SignedInPerson;
}

/** Thrown when the server refuses the People token: the session is over. */
export class PeopleSessionEnded extends Error {
  constructor() {
    super("Your session has ended. Sign in again.");
    this.name = "PeopleSessionEnded";
  }
}

/*
 * Every call but the sign-in sends the People token itself, with auth off:
 * a People token is never the User session's, and a refusal of it must not
 * sign a User out of the platform in the same browser.
 */
async function asPerson<T>(token: string, path: string, init: { method?: string; body?: object; signal?: AbortSignal } = {}): Promise<T> {
  try {
    return await requestJSON<T>(path, { ...init, auth: false, headers: { Authorization: `Bearer ${token}` } });
  } catch (error) {
    if (error instanceof RequestError && error.status === 401) {
      throw new PeopleSessionEnded();
    }
    throw error;
  }
}

const taskPath = (id: string) => `/people/tasks/${encodeURIComponent(id)}`;

/** A person's own routes: sign in, and the tasks given or offered to them. */
export const peopleService = {
  async signIn(projectId: string, username: string, password: string, signal?: AbortSignal): Promise<PeopleSession> {
    const data = await requestJSON<Partial<PeopleSession> & { err?: string }>("/people/login", {
      method: "POST",
      body: { project_id: projectId, username, password },
      signal,
      auth: false,
      checksCredentials: true,
    });
    raiseIfRefused(data);
    if (!data.token || !data.person) {
      throw new Error("The server did not answer with a session.");
    }
    return { token: data.token, expires_at: data.expires_at ?? "", person: data.person };
  },

  /** The tasks given or offered to the person in one project; the home project when none is named. */
  async listTasks(token: string, signal?: AbortSignal, projectId?: string): Promise<PersonTask[]> {
    const path = projectId ? `/people/tasks?project_id=${encodeURIComponent(projectId)}` : "/people/tasks";
    const data = raiseIfRefused(await asPerson<{ tasks?: PersonTask[]; err?: string }>(token, path, { signal }));
    return data.tasks ?? [];
  },

  /**
   * listTasks, with why each task is the person's. Up to 200 tasks: an inbox
   * shows them all at once, across every organization.
   */
  async listTasksWithReasons(token: string, signal?: AbortSignal, projectId?: string): Promise<PersonTaskList> {
    const query = new URLSearchParams({ page_size: "200" });
    if (projectId) query.set("project_id", projectId);
    const data = raiseIfRefused(
      await asPerson<{ tasks?: PersonTask[]; because?: Record<string, TaskReason>; err?: string }>(token, `/people/tasks?${query}`, { signal }),
    );
    return { tasks: data.tasks ?? [], because: data.because ?? {} };
  },

  /**
   * Every project that can give the person work, home first, with how many
   * tasks wait in each. An engine without the route answers 404, which reads
   * as the home project alone.
   */
  async listProjects(token: string, signal?: AbortSignal): Promise<PersonProject[]> {
    try {
      const data = raiseIfRefused(await asPerson<{ projects?: PersonProject[]; err?: string }>(token, "/people/projects", { signal }));
      return data.projects ?? [];
    } catch (failure) {
      if (failure instanceof RequestError && failure.status === 404) return [];
      throw failure;
    }
  },

  async getTask(token: string, id: string, signal?: AbortSignal): Promise<PersonTask> {
    const data = raiseIfRefused(await asPerson<{ task?: PersonTask; err?: string }>(token, taskPath(id), { signal }));
    if (!data.task) {
      throw new Error("The server did not answer with the task.");
    }
    return data.task;
  },

  async claim(token: string, id: string): Promise<void> {
    raiseIfRefused(await asPerson<{ err?: string }>(token, `${taskPath(id)}/claim`, { method: "POST" }));
  },

  async release(token: string, id: string): Promise<void> {
    raiseIfRefused(await asPerson<{ err?: string }>(token, `${taskPath(id)}/release`, { method: "POST" }));
  },

  async complete(token: string, id: string, variables: Record<string, unknown>): Promise<void> {
    raiseIfRefused(await asPerson<{ err?: string }>(token, `${taskPath(id)}/complete`, { method: "POST", body: { variables } }));
  },
};

/** A key one of the person's systems uses, as they see it: never the key itself. */
export interface PersonAPIKey {
  id: string;
  name: string;
  prefix: string;
  created_at: string;
  last_used_at?: string;
  revoked_at?: string;
  /** When it stops working; none from an engine where keys do not end. */
  expires_at?: string;
}

/** The person's keys: made and revoked with their sign-in, never with a key. */
export const personKeyService = {
  async list(token: string, signal?: AbortSignal): Promise<PersonAPIKey[]> {
    const data = raiseIfRefused(await asPerson<{ keys?: PersonAPIKey[]; err?: string }>(token, "/people/keys", { signal }));
    return data.keys ?? [];
  },

  /** Makes a key and returns it with the key itself, shown this once. */
  async create(token: string, name: string): Promise<{ key: PersonAPIKey; token: string }> {
    const data = raiseIfRefused(
      await asPerson<{ key?: PersonAPIKey; token?: string; err?: string }>(token, "/people/keys", { method: "POST", body: { name } }),
    );
    if (!data.key || !data.token) {
      throw new Error("The server did not answer with the key.");
    }
    return { key: data.key, token: data.token };
  },

  async revoke(token: string, id: string): Promise<void> {
    raiseIfRefused(await asPerson<{ err?: string }>(token, `/people/keys/${encodeURIComponent(id)}`, { method: "DELETE" }));
  },
};

/** A phone or browser a person registered for push, as they see it: never the token. */
export interface PersonDevice {
  id: string;
  platform: "android" | "ios" | "web";
  label?: string;
  token_tail: string;
  created_at: string;
  last_sent_at?: string;
}

/** The person's push devices. Their app registers one; here they see and remove them. */
export const personDeviceService = {
  async list(token: string, signal?: AbortSignal): Promise<PersonDevice[]> {
    const data = raiseIfRefused(await asPerson<{ devices?: PersonDevice[]; err?: string }>(token, "/people/devices", { signal }));
    return data.devices ?? [];
  },

  async remove(token: string, id: string): Promise<void> {
    raiseIfRefused(await asPerson<{ err?: string }>(token, `/people/devices/${encodeURIComponent(id)}`, { method: "DELETE" }));
  },
};

/** What a person may do with a task, from where it stands. */
export function actionsFor(task: PersonTask, username: string): { claim: boolean; release: boolean; complete: boolean } {
  const holder = task.assignee?.username ?? "";
  if (holder === "") {
    return { claim: true, release: false, complete: false };
  }
  if (holder !== username) {
    return { claim: false, release: false, complete: false };
  }
  // Theirs. A task they took from a pool can go back; one given to them by
  // name has nobody to go back to, so the server refuses that release.
  const fromPool = (task.candidate_users?.length ?? 0) > 0 || (task.candidate_groups?.length ?? 0) > 0;
  return { claim: false, release: fromPool && task.status === "claimed", complete: true };
}
