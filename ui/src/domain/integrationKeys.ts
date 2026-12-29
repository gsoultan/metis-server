import { ROLE_OPTIONS, type RoleOption } from './roles';

/**
 * An organization's integration API key as its administrators see it: never
 * the key itself, which is shown once, when it is made. The shape metis-server
 * answers GET /integration-keys with.
 */
export interface IntegrationKey {
  id: string;
  organization_id: string;
  name: string;
  prefix: string;
  roles: string[];
  created_by: string;
  created_at: string;
  expires_at?: string;
  last_used_at?: string;
  revoked_at?: string;
}

/** A key just made: the key as listed, and the key itself, shown this once. */
export interface MadeIntegrationKey extends IntegrationKey {
  token: string;
}

/** The base role: starts processes and works the tasks given to it. */
export const KEY_USER_ROLE = 'USER';

/**
 * The roles a key may be given, in the order the picker offers them. The
 * server refuses Administrator for a key, so it is not offered: a key is a
 * password nobody types, with no second factor, and must not be a way to
 * change who may do what.
 */
export const KEY_ROLE_OPTIONS: readonly RoleOption[] = [
  { value: KEY_USER_ROLE, label: 'User', description: 'Starts processes and works the tasks given to it' },
  ...ROLE_OPTIONS.filter((option) => option.value !== 'ADMIN'),
];

/** What a role is called on a key, for a badge. */
export function keyRoleLabel(role: string): string {
  return KEY_ROLE_OPTIONS.find((option) => option.value === role)?.label ?? role;
}

/** How long a new key lasts. `never` sends no expiry. */
export type KeyLifetime = '30d' | '90d' | '1y' | 'never';

export const KEY_LIFETIMES: readonly { value: KeyLifetime; label: string }[] = [
  { value: '30d', label: '30 days' },
  { value: '90d', label: '90 days' },
  { value: '1y', label: '1 year' },
  { value: 'never', label: 'Never' },
];

/** The lifetime a new key is offered with: long enough for a program, short enough to be rotated. */
export const DEFAULT_KEY_LIFETIME: KeyLifetime = '90d';

const DAYS_IN: Record<Exclude<KeyLifetime, 'never' | '1y'>, number> = { '30d': 30, '90d': 90 };

/** When a key made at `now` with `lifetime` stops working, or undefined for one that never does. */
export function keyExpiry(lifetime: KeyLifetime, now: Date): Date | undefined {
  if (lifetime === 'never') return undefined;
  const expiry = new Date(now);
  if (lifetime === '1y') {
    expiry.setFullYear(expiry.getFullYear() + 1);
    return expiry;
  }
  expiry.setDate(expiry.getDate() + DAYS_IN[lifetime]);
  return expiry;
}

/** A key within this many days of its expiry is flagged, so it is rotated before a program stops. */
export const EXPIRES_SOON_DAYS = 14;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Where a key stands at `now`: working, close to expiring, expired or revoked. */
export type KeyStanding =
  | { kind: 'live' }
  | { kind: 'expiring'; days: number }
  | { kind: 'expired' }
  | { kind: 'revoked' };

/** What keyStanding and sortKeys read of a key: any key Metis lists has these. */
export type ExpiringKey = Pick<IntegrationKey, 'created_at' | 'expires_at' | 'revoked_at'>;

export function keyStanding(key: ExpiringKey, now: Date): KeyStanding {
  if (key.revoked_at) return { kind: 'revoked' };
  if (!key.expires_at) return { kind: 'live' };
  const left = new Date(key.expires_at).getTime() - now.getTime();
  if (left <= 0) return { kind: 'expired' };
  const days = Math.ceil(left / DAY_MS);
  return days <= EXPIRES_SOON_DAYS ? { kind: 'expiring', days } : { kind: 'live' };
}

/**
 * Keys in the order a list shows them: the ones still working first, newest
 * first, then the ones that stopped. A revoked or expired key stays listed so
 * an administrator can see what stopped working and when.
 */
export function sortKeys<K extends ExpiringKey>(keys: readonly K[], now: Date): K[] {
  const working = (key: K) => {
    const kind = keyStanding(key, now).kind;
    return kind === 'live' || kind === 'expiring';
  };
  return [...keys].sort((a, b) => {
    const byWorking = Number(working(b)) - Number(working(a));
    if (byWorking !== 0) return byWorking;
    return b.created_at.localeCompare(a.created_at);
  });
}
