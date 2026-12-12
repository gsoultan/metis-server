/**
 * Setting the teams a person is in, by hand.
 *
 * A team is what a step offers its task to, so a person in several teams sees
 * the tasks offered to each. The engine takes the whole list and makes it the
 * person's teams: a team left out is left, and a team named for the first
 * time is created.
 */

/** The longest team name the engine stores. */
export const MAX_TEAM_NAME_LENGTH = 255;

/** The teams as the engine takes them: trimmed, without blanks or repeats, alphabetical. */
export function teamsToSave(teams: readonly string[]): string[] {
  const names = new Set<string>();
  for (const team of teams) {
    const name = team.trim();
    if (name !== '') names.add(name);
  }
  return [...names].sort((a, b) => a.localeCompare(b));
}

/** Whether saving would change anything. */
export function teamsChanged(before: readonly string[], after: readonly string[]): boolean {
  const a = teamsToSave(before);
  const b = teamsToSave(after);
  return a.length !== b.length || a.some((name, i) => name !== b[i]);
}

/** The teams in the new list the project does not have yet, which saving creates. */
export function newTeams(teams: readonly string[], existing: readonly string[]): string[] {
  const known = new Set(existing);
  return teamsToSave(teams).filter((name) => !known.has(name));
}

/** What saving did, in a sentence. */
export function teamsSavedMessage(name: string, teams: readonly string[], created: number): string {
  const list = teams.length === 0 ? `${name} is in no team now.` : `${name} is in ${teams.join(', ')}.`;
  if (created === 0) return list;
  return `${list} ${created} new ${created === 1 ? 'team was' : 'teams were'} created.`;
}

/** The teams in the old list that the new one leaves out. */
export function teamsLeft(before: readonly string[], after: readonly string[]): string[] {
  const kept = new Set(teamsToSave(after).map((name) => name.toLowerCase()));
  return teamsToSave(before).filter((name) => !kept.has(name.toLowerCase()));
}

/** What moving the work from the teams left did, in a sentence, or '' when nothing was asked. */
export function teamWorkMessage(result: { moved: number; kept?: readonly unknown[] } | undefined): string {
  if (!result) return '';
  const kept = result.kept?.length ?? 0;
  const moved = `${result.moved} ${result.moved === 1 ? 'task' : 'tasks'} moved.`;
  return kept ? `${moved} ${kept} could not move and ${kept === 1 ? 'stays' : 'stay'} with them.` : moved;
}
