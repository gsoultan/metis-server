/**
 * An organization's inbox apps as its administrators see them: keys that
 * third-party apps, such as an HR portal or a chat bot, use to show people
 * their tasks and let them act. One key acts for many people, naming one on
 * each call. The shape the engine answers GET /inbox-apps with; never the key
 * itself, which is shown once, when it is made.
 */
export interface InboxApp {
  id: string;
  organization_id: string;
  name: string;
  prefix: string;
  /** Acts for anybody active in the organization; otherwise only for people in units. */
  all_people: boolean;
  units?: string[];
  /** The units inside a named unit count too. */
  include_inside: boolean;
  can_claim: boolean;
  can_complete: boolean;
  created_by: string;
  created_at: string;
  expires_at?: string;
  last_used_at?: string;
  revoked_at?: string;
}

/** An app just made, or a second key for one: the app, and the key itself, shown this once. */
export interface MadeInboxApp {
  app: InboxApp;
  token: string;
}

/** What a new app is made with. */
export interface InboxAppDraft {
  name: string;
  all_people: boolean;
  units: string[];
  include_inside: boolean;
  can_claim: boolean;
  can_complete: boolean;
  expires_at?: string;
}

/** The longest name the engine takes for an app, and the most units one may name. */
export const MAX_APP_NAME = 100;
export const MAX_APP_UNITS = 50;

/** Whether a draft can be sent: a name, and somebody it acts for. */
export function draftReady(draft: InboxAppDraft): boolean {
  const name = draft.name.trim();
  if (name === '' || [...name].length > MAX_APP_NAME) return false;
  if (draft.all_people) return true;
  return draft.units.length > 0 && draft.units.length <= MAX_APP_UNITS;
}

/** Who an app acts for, said in a few words for its row. */
export function actsFor(app: Pick<InboxApp, 'all_people' | 'units' | 'include_inside'>): string {
  if (app.all_people) return 'Everyone in the organization';
  const units = app.units ?? [];
  if (units.length === 0) return 'Nobody';
  const named = units.length <= 3 ? units.join(', ') : `${units.slice(0, 3).join(', ')} and ${units.length - 3} more`;
  return app.include_inside ? `${named}, and units inside` : named;
}

/** What an app may do beyond reading the person's inbox, for its badges. */
export function appCan(app: Pick<InboxApp, 'can_claim' | 'can_complete'>): string[] {
  const can = ['See tasks'];
  if (app.can_claim) can.push('Claim and release');
  if (app.can_complete) can.push('Complete');
  return can;
}

/** How an organization lets its people make their own API keys. */
export interface PersonalKeyPolicy {
  keys_on: boolean;
  /** The longest a key lives, in days: one of PERSONAL_KEY_DAYS. */
  max_days: number;
  updated_by?: string;
  updated_at?: string;
}

/** The longest lives an organization can choose for its people's own keys. */
export const PERSONAL_KEY_DAYS = [7, 14, 30] as const;
