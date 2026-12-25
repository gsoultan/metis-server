import { describe, expect, test } from 'bun:test';
import { KEY_ROLE_OPTIONS, keyExpiry, keyRoleLabel, keyStanding, sortKeys, type IntegrationKey } from './integrationKeys';

const NOW = new Date('2026-12-24T04:00:00Z');

const key = (over: Partial<IntegrationKey>): IntegrationKey => ({
  id: 'k',
  organization_id: 'o',
  name: 'erp',
  prefix: 'mik_abcdefgh',
  roles: ['USER'],
  created_by: 'gembit',
  created_at: '2026-12-01T00:00:00Z',
  ...over,
});

describe('integration keys', () => {
  test('never offers the administrator role', () => {
    expect(KEY_ROLE_OPTIONS.map((o) => o.value)).not.toContain('ADMIN');
    expect(KEY_ROLE_OPTIONS[0]?.value).toBe('USER');
  });

  test('names roles in plain words, and keeps one it does not know', () => {
    expect(keyRoleLabel('OPERATOR')).toBe('Operator');
    expect(keyRoleLabel('SOMETHING_NEW')).toBe('SOMETHING_NEW');
  });

  test.each([
    ['30d', '2027-01-23T04:00:00.000Z'],
    ['90d', '2027-03-24T04:00:00.000Z'],
    ['1y', '2027-12-24T04:00:00.000Z'],
  ] as const)('a %s key expires on %s', (lifetime, expected) => {
    expect(keyExpiry(lifetime, NOW)?.toISOString()).toBe(expected);
  });

  test('a key that never expires sends no expiry', () => {
    expect(keyExpiry('never', NOW)).toBeUndefined();
  });

  test.each([
    ['revoked', key({ revoked_at: '2026-12-20T00:00:00Z', expires_at: '2027-12-01T00:00:00Z' }), { kind: 'revoked' }],
    ['no expiry', key({}), { kind: 'live' }],
    ['far expiry', key({ expires_at: '2027-06-01T00:00:00Z' }), { kind: 'live' }],
    ['expiring in 6 days', key({ expires_at: '2026-12-30T00:00:00Z' }), { kind: 'expiring', days: 6 }],
    ['expired', key({ expires_at: '2026-12-23T00:00:00Z' }), { kind: 'expired' }],
  ] as const)('standing: %s', (_name, k, expected) => {
    expect(keyStanding(k, NOW)).toEqual(expected);
  });

  test('lists working keys first, newest first', () => {
    const sorted = sortKeys(
      [
        key({ id: 'old', created_at: '2026-01-01T00:00:00Z' }),
        key({ id: 'revoked', created_at: '2026-12-10T00:00:00Z', revoked_at: '2026-12-11T00:00:00Z' }),
        key({ id: 'new', created_at: '2026-12-15T00:00:00Z' }),
        key({ id: 'expired', created_at: '2026-12-16T00:00:00Z', expires_at: '2026-12-20T00:00:00Z' }),
      ],
      NOW,
    );
    expect(sorted.map((k) => k.id)).toEqual(['new', 'old', 'expired', 'revoked']);
  });
});
