/**
 * The platform team's routes, reached from Global. The engine refuses anybody
 * off the team; the pages show that refusal plainly.
 */
import type {
  NewAdministrator,
  PlatformAssignment,
  PlatformOrganization,
  PlatformOverview,
  PlatformStanding,
  PlatformTeamMember,
} from '../../domain/platform';
import { raiseIfRefused } from '../raise';
import { requestJSON } from '../shared/rest';

type Reply = { err?: string };

const post = (body: unknown) => ({ method: 'POST', body: JSON.stringify(body) });
const org = (id: string) => `/platform/organizations/${encodeURIComponent(id)}`;

export const platformService = {
  /** What the signed-in account is on the platform. Anybody signed in may ask. */
  async standing(signal?: AbortSignal): Promise<PlatformStanding> {
    return raiseIfRefused(await requestJSON<PlatformStanding & Reply>('/platform/me', { signal }));
  },

  /** The servers, databases, background work and each organization's use. */
  async overview(signal?: AbortSignal): Promise<PlatformOverview> {
    const reply = raiseIfRefused(await requestJSON<Partial<PlatformOverview> & Reply>('/platform/overview', { signal }));
    return {
      at: reply.at ?? new Date().toISOString(),
      servers: reply.servers ?? [],
      databases: reply.databases ?? [],
      jobs: reply.jobs ?? { waiting: 0, running: 0, failed: 0 },
      organizations: reply.organizations ?? [],
    };
  },

  /** Every organization on the installation. */
  async organizations(signal?: AbortSignal): Promise<PlatformOrganization[]> {
    const reply = raiseIfRefused(
      await requestJSON<{ organizations?: PlatformOrganization[] } & Reply>('/platform/organizations', { signal }),
    );
    return reply.organizations ?? [];
  },

  /** Makes an organization with its first administrator; the team member does not join it. */
  async createOrganization(input: {
    name: string;
    description?: string;
    administrator: NewAdministrator;
  }): Promise<{ organizationId: string; administratorId: string }> {
    const reply = raiseIfRefused(
      await requestJSON<{ organization?: { id: string }; administrator_id?: string } & Reply>(
        '/platform/organizations',
        post(input),
      ),
    );
    return { organizationId: reply.organization?.id ?? '', administratorId: reply.administrator_id ?? '' };
  },

  /** Makes an account an administrator of the organization; its administrators are told. */
  async addAdministrator(id: string, administrator: NewAdministrator): Promise<void> {
    raiseIfRefused(await requestJSON<Reply>(`${org(id)}/administrators`, post(administrator)));
  },

  async suspend(id: string, reason: string): Promise<void> {
    raiseIfRefused(await requestJSON<Reply>(`${org(id)}/suspend`, post({ reason })));
  },

  async reactivate(id: string): Promise<void> {
    raiseIfRefused(await requestJSON<Reply>(`${org(id)}/reactivate`, { method: 'POST' }));
  },

  /** Deletes a suspended organization with no project left; its name has to be typed. */
  async deleteOrganization(id: string, confirmName: string): Promise<void> {
    raiseIfRefused(
      await requestJSON<Reply>(org(id), { method: 'DELETE', body: JSON.stringify({ confirm_name: confirmName }) }),
    );
  },

  /** Who of the team was let into the organization, open or not. */
  async organizationAssignments(id: string, signal?: AbortSignal): Promise<PlatformAssignment[]> {
    const reply = raiseIfRefused(
      await requestJSON<{ assignments?: PlatformAssignment[] } & Reply>(`${org(id)}/assignments`, { signal }),
    );
    return reply.assignments ?? [];
  },

  /** The signed-in member's own assignments. */
  async myAssignments(signal?: AbortSignal): Promise<PlatformAssignment[]> {
    const reply = raiseIfRefused(
      await requestJSON<{ assignments?: PlatformAssignment[] } & Reply>('/platform/assignments', { signal }),
    );
    return reply.assignments ?? [];
  },

  /** Lets the signed-in member into the organization with a role, a reason and an end. */
  async assignMyself(id: string, input: { role: string; reason: string; days: number }): Promise<PlatformAssignment> {
    return raiseIfRefused(await requestJSON<PlatformAssignment & Reply>(`${org(id)}/assignment`, post(input)));
  },

  /** Ends the signed-in member's assignment into the organization. */
  async endAssignment(id: string): Promise<void> {
    raiseIfRefused(await requestJSON<Reply>(`${org(id)}/assignment`, { method: 'DELETE' }));
  },

  /** The platform team, the owner among them. */
  async team(signal?: AbortSignal): Promise<PlatformTeamMember[]> {
    const reply = raiseIfRefused(await requestJSON<{ members?: PlatformTeamMember[] } & Reply>('/platform/team', { signal }));
    return reply.members ?? [];
  },

  /** Makes an account that exists a super administrator. The owner's. */
  async addSuperAdmin(accountId: string): Promise<void> {
    raiseIfRefused(await requestJSON<Reply>('/platform/team', post({ account_id: accountId })));
  },

  /** Makes a new account, in no organization, a super administrator. The owner's. */
  async createSuperAdmin(input: { username: string; display_name?: string; email?: string; password: string }): Promise<string> {
    const reply = raiseIfRefused(await requestJSON<{ account_id?: string } & Reply>('/platform/team/accounts', post(input)));
    return reply.account_id ?? '';
  },

  async removeFromTeam(accountId: string): Promise<void> {
    raiseIfRefused(await requestJSON<Reply>(`/platform/team/${encodeURIComponent(accountId)}`, { method: 'DELETE' }));
  },

  /** The owner offers the ownership to a super administrator, who must accept it. */
  async offerOwnership(accountId: string): Promise<void> {
    raiseIfRefused(await requestJSON<Reply>('/platform/ownership/offer', post({ account_id: accountId })));
  },

  async withdrawOwnership(): Promise<void> {
    raiseIfRefused(await requestJSON<Reply>('/platform/ownership/offer', { method: 'DELETE' }));
  },

  async acceptOwnership(): Promise<void> {
    raiseIfRefused(await requestJSON<Reply>('/platform/ownership/accept', { method: 'POST' }));
  },
};
