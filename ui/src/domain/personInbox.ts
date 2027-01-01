import type { PersonProject, PersonTask, TaskReason } from '../services/domains/peopleService';

/** One task of the person's inbox, with the project and organization it is in and why it is theirs. */
export interface InboxRow {
  task: PersonTask;
  project: PersonProject;
  reason?: TaskReason;
}

/** What one project answered: its tasks and why each is the person's. */
export interface ProjectTasks {
  project: PersonProject;
  tasks: PersonTask[];
  because?: Record<string, TaskReason>;
}

/** An organization the person has work in, with how many of their tasks are there. */
export interface InboxOrganization {
  id: string;
  name: string;
  count: number;
}

const dueTime = (task: PersonTask) => (task.due_date ? Date.parse(task.due_date) : Number.POSITIVE_INFINITY);
const createdTime = (task: PersonTask) => (task.created_at ? Date.parse(task.created_at) : 0);

/**
 * Every project's tasks in one list: the soonest due first, then those with
 * no due date, oldest first.
 */
export function mergeInbox(answers: ProjectTasks[]): InboxRow[] {
  const rows = answers.flatMap(({ project, tasks, because }) => tasks.map((task) => ({ task, project, reason: because?.[task.id] })));
  return rows.sort((a, b) => dueTime(a.task) - dueTime(b.task) || createdTime(a.task) - createdTime(b.task));
}

/** The organizations the rows are in, by name, each with its count. */
export function inboxOrganizations(rows: InboxRow[]): InboxOrganization[] {
  const byID = new Map<string, InboxOrganization>();
  for (const { project } of rows) {
    const known = byID.get(project.organization.id);
    if (known) known.count += 1;
    else byID.set(project.organization.id, { id: project.organization.id, name: project.organization.name, count: 1 });
  }
  return [...byID.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** The rows of one organization, or all of them for null, whose task name holds the search. */
export function filterInbox(rows: InboxRow[], organizationID: string | null, search: string): InboxRow[] {
  const needle = search.trim().toLocaleLowerCase();
  return rows.filter(
    ({ task, project }) =>
      (organizationID === null || project.organization.id === organizationID) && (!needle || task.name.toLocaleLowerCase().includes(needle)),
  );
}

/**
 * Where each organization writes to the person, one entry per organization
 * that has an address, by name. Empty when they are in one organization, where
 * there is nothing to tell apart.
 */
export function mailAddresses(projects: PersonProject[]): { organization: string; email: string }[] {
  const byID = new Map<string, { organization: string; email: string }>();
  for (const project of projects) {
    if (project.email && !byID.has(project.organization.id)) {
      byID.set(project.organization.id, { organization: project.organization.name, email: project.email });
    }
  }
  const organizations = new Set(projects.map((project) => project.organization.id));
  if (organizations.size < 2) return [];
  return [...byID.values()].sort((a, b) => a.organization.localeCompare(b.organization));
}
