/**
 * Which of the organization's people a project can give work to: its inbox,
 * its task assignments and the People sign-in reach only them.
 *
 * The engine still names the units mode and list "groups"; the page calls
 * them units, which is what they are.
 */

export type PeopleScopeMode = 'everyone' | 'groups' | 'picked';

export interface PeopleScope {
  mode: PeopleScopeMode;
  /** The chosen units, read in units mode and kept in picked mode. */
  groups: string[];
  /** The people chosen by name, in picked and units mode. */
  people: string[];
}

/** A person as the scope's impact names them. */
export interface ScopePerson {
  id: string;
  username: string;
  display_name?: string;
}

/** What a change of scope does, worked out before it is made. */
export interface PeopleScopeImpact {
  scope: PeopleScope;
  before: number;
  after: number;
  added: number;
  left_out: ScopePerson[];
  left_out_count: number;
  open_tasks: number;
  applied: boolean;
}

/** One sentence saying who the project gives work to, for the People page. */
export function scopeSummary(scope: PeopleScope, unitNames: (id: string) => string | undefined): string {
  if (scope.mode === 'everyone') return 'everyone in the organization';
  const picked = scope.people.length;
  const pickedText = picked === 1 ? '1 person picked by name' : `${picked} people picked by name`;
  if (scope.mode === 'picked') return pickedText;
  const names = scope.groups.map(unitNames).filter((name): name is string => !!name);
  const units = names.length === 0 ? 'no units yet' : names.length <= 3 ? names.join(', ') : `${names.slice(0, 3).join(', ')} and ${names.length - 3} more`;
  const inUnits = names.length === 0 ? units : `people in ${units}, and the units inside them`;
  return picked > 0 ? `${inUnits}, plus ${pickedText}` : inUnits;
}
