import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { actionsFor, peopleService, PeopleSessionEnded, type PersonTask } from './peopleService';
import { projectFromSearch } from './peopleSession';

const task = (over: Partial<PersonTask>): PersonTask => ({ id: 't1', name: 'Approve', status: 'unclaimed', ...over });

describe('what a person may do with a task', () => {
  it('takes a pool task nobody holds, and does nothing else with it yet', () => {
    expect(actionsFor(task({ candidate_groups: [{ name: 'approvers' }] }), 'ada')).toEqual({ claim: true, release: false, complete: false });
  });

  it('completes a task given to them by name, and cannot give it back', () => {
    expect(actionsFor(task({ status: 'claimed', assignee: { username: 'ada' } }), 'ada')).toEqual({ claim: false, release: false, complete: true });
  });

  it('completes or gives back a pool task they took', () => {
    const taken = task({ status: 'claimed', assignee: { username: 'ada' }, candidate_users: [{ username: 'ada' }, { username: 'bob' }] });
    expect(actionsFor(taken, 'ada')).toEqual({ claim: false, release: true, complete: true });
  });

  it('does nothing with a task somebody else holds', () => {
    expect(actionsFor(task({ status: 'claimed', assignee: { username: 'bob' } }), 'ada')).toEqual({ claim: false, release: false, complete: false });
  });
});

describe('the People routes', () => {
  const realFetch = globalThis.fetch;
  let seen: { url: string; init: RequestInit }[] = [];
  let answer: Response;

  beforeEach(() => {
    seen = [];
    globalThis.fetch = (async (url: string, init: RequestInit) => {
      seen.push({ url, init });
      return answer.clone();
    }) as typeof fetch;
  });
  afterEach(() => {
    globalThis.fetch = realFetch;
  });

  it("send the person's own token, never the User session's", async () => {
    answer = new Response(JSON.stringify({ tasks: [task({})] }), { status: 200 });
    const tasks = await peopleService.listTasks('v4.local.person');
    expect(tasks).toHaveLength(1);
    expect((seen[0].init.headers as Record<string, string>).Authorization).toBe('Bearer v4.local.person');
  });

  it('ask for the tasks of the project chosen, and the home project when none is', async () => {
    answer = new Response(JSON.stringify({ tasks: [] }), { status: 200 });
    await peopleService.listTasks('t', undefined, 'p 2');
    await peopleService.listTasks('t');
    expect(seen[0].url).toEndWith('/people/tasks?project_id=p%202');
    expect(seen[1].url).toEndWith('/people/tasks');
  });

  it('ask for a whole inbox of the project chosen, with why each task is theirs', async () => {
    const because = { t1: { positions: [{ group_id: 'g', group_name: 'Board', kind: 'Board', head: true, title: 'Chair' }] } };
    answer = new Response(JSON.stringify({ tasks: [task({})], because }), { status: 200 });
    const listed = await peopleService.listTasksWithReasons('t', undefined, 'p 2');
    expect(seen[0].url).toEndWith('/people/tasks?page_size=200&project_id=p+2');
    expect(listed.because).toEqual(because);
    answer = new Response(JSON.stringify({ tasks: [] }), { status: 200 });
    expect((await peopleService.listTasksWithReasons('t')).because).toEqual({});
    expect(seen[1].url).toEndWith('/people/tasks?page_size=200');
  });

  it('list the projects that give the person work', async () => {
    const project = { id: 'p1', name: 'Payroll', organization: { id: 'o', name: 'Acme' }, home: true, open: 2 };
    answer = new Response(JSON.stringify({ projects: [project] }), { status: 200 });
    expect(await peopleService.listProjects('t')).toEqual([project]);
    expect(seen[0].url).toEndWith('/people/projects');
  });

  it('read an engine without the projects route as the home project alone', async () => {
    answer = new Response(JSON.stringify({ error: 'not found' }), { status: 404 });
    expect(await peopleService.listProjects('t')).toEqual([]);
  });

  it('say the session is over when the token is refused', async () => {
    answer = new Response(JSON.stringify({ error: 'unauthorized' }), { status: 401 });
    await expect(peopleService.listTasks('v4.local.old')).rejects.toBeInstanceOf(PeopleSessionEnded);
  });

  it('send the completion as variables', async () => {
    answer = new Response('{}', { status: 200 });
    await peopleService.complete('tok', 'a/b', { approved: true });
    expect(seen[0].url).toEndWith('/people/tasks/a%2Fb/complete');
    expect(JSON.parse(String(seen[0].init.body))).toEqual({ variables: { approved: true } });
  });
});

describe('the sign-in address', () => {
  it('names the project in its query', () => {
    expect(projectFromSearch('?project=0193-abc')).toBe('0193-abc');
    expect(projectFromSearch('')).toBe('');
  });
});
