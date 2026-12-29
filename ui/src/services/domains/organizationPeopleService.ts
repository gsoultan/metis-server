import { requestJSON } from "../shared/rest";
import type {
  FormerNameOwner,
  GroupChange,
  GroupMember,
  GroupRole,
  NewGroup,
  OrganizationGroup,
  OrganizationPerson,
  PersonShare,
  PersonShares,
  ShareEnding,
} from "../../domain/organizationPeople";

/** One page of an organization's people, searched on the server. */
export interface OrganizationPeopleQuery {
  page: number;
  pageSize: number;
  search: string;
}

interface OrganizationPeopleResponse {
  people?: OrganizationPerson[];
  total?: number;
  page?: number;
  page_size?: number;
  has_more?: boolean;
}

const organizationPath = (organizationId: string, rest: string) =>
  `/organizations/${encodeURIComponent(organizationId)}${rest}`;

/**
 * An organization's people, its groups and the people it shares.
 *
 * Kept apart from the project's directory: these are one record per person
 * for the whole organization, which every project names from.
 */
export const organizationPeopleService = {
  async listOrganizationPeople(organizationId: string, query: OrganizationPeopleQuery, signal?: AbortSignal) {
    const params = new URLSearchParams({ page: String(query.page), page_size: String(query.pageSize) });
    if (query.search) params.set("q", query.search);
    const response = await requestJSON<OrganizationPeopleResponse>(organizationPath(organizationId, `/people?${params}`), { signal });
    return {
      people: response.people ?? [],
      pageInfo: {
        total: response.total ?? 0,
        page: response.page ?? query.page,
        pageSize: response.page_size ?? query.pageSize,
        hasMore: response.has_more ?? false,
      },
    };
  },

  async listOrganizationGroups(organizationId: string, signal?: AbortSignal) {
    const response = await requestJSON<{ groups?: OrganizationGroup[] }>(organizationPath(organizationId, "/people-groups"), { signal });
    return response.groups ?? [];
  },

  async createOrganizationGroup(organizationId: string, group: NewGroup) {
    const response = await requestJSON<{ group: OrganizationGroup }>(organizationPath(organizationId, "/people-groups"), {
      method: "POST",
      body: group,
    });
    return response.group;
  },

  async changeOrganizationGroup(organizationId: string, groupId: string, change: GroupChange) {
    const response = await requestJSON<{ group: OrganizationGroup }>(
      organizationPath(organizationId, `/people-groups/${encodeURIComponent(groupId)}`),
      { method: "PATCH", body: change },
    );
    return response.group;
  },

  /**
   * Lets a former name go: steps that name it reach nobody after this, and
   * someone else can be given it.
   */
  async forgetFormerName(organizationId: string, owner: FormerNameOwner, name: string) {
    const base = owner.kind === "unit" ? "/people-groups/" : "/people/";
    await requestJSON<unknown>(
      organizationPath(organizationId, `${base}${encodeURIComponent(owner.id)}/former-names/${encodeURIComponent(name)}`),
      { method: "DELETE" },
    );
  },

  async deleteOrganizationGroup(organizationId: string, groupId: string) {
    await requestJSON<unknown>(organizationPath(organizationId, `/people-groups/${encodeURIComponent(groupId)}`), { method: "DELETE" });
  },

  async listOrganizationGroupMembers(organizationId: string, groupId: string, signal?: AbortSignal) {
    const response = await requestJSON<{ members?: GroupMember[] }>(
      organizationPath(organizationId, `/people-groups/${encodeURIComponent(groupId)}/members`),
      { signal },
    );
    return response.members ?? [];
  },

  async setOrganizationGroupMember(organizationId: string, groupId: string, personId: string, role: GroupRole, main: boolean) {
    await requestJSON<unknown>(
      organizationPath(organizationId, `/people-groups/${encodeURIComponent(groupId)}/members/${encodeURIComponent(personId)}`),
      { method: "PUT", body: { role, main } },
    );
  },

  async removeOrganizationGroupMember(organizationId: string, groupId: string, personId: string) {
    await requestJSON<unknown>(
      organizationPath(organizationId, `/people-groups/${encodeURIComponent(groupId)}/members/${encodeURIComponent(personId)}`),
      { method: "DELETE" },
    );
  },

  async listPersonShares(organizationId: string, signal?: AbortSignal): Promise<PersonShares> {
    const response = await requestJSON<Partial<PersonShares>>(organizationPath(organizationId, "/people-shares"), { signal });
    return { outgoing: response.outgoing ?? [], incoming: response.incoming ?? [] };
  },

  async sharePerson(organizationId: string, personId: string, toOrganizationId: string) {
    const response = await requestJSON<{ share: PersonShare }>(
      organizationPath(organizationId, `/people/${encodeURIComponent(personId)}/shares`),
      { method: "POST", body: { organization_id: toOrganizationId } },
    );
    return response.share;
  },

  async acceptPersonShare(organizationId: string, shareId: string) {
    const response = await requestJSON<{ share: PersonShare }>(
      organizationPath(organizationId, `/people-shares/${encodeURIComponent(shareId)}/accept`),
      { method: "POST" },
    );
    return response.share;
  },

  /** Ends a share; a dry run says what the receiving organization would lose. */
  /** Forgets the organization's own ID and email for a shared person, so its next import asks again. */
  async unlinkSharedPerson(organizationId: string, personId: string) {
    await requestJSON<unknown>(organizationPath(organizationId, `/people/${encodeURIComponent(personId)}/link`), { method: "DELETE" });
  },

  async endPersonShare(organizationId: string, shareId: string, dryRun: boolean) {
    const path = organizationPath(organizationId, `/people-shares/${encodeURIComponent(shareId)}`);
    return requestJSON<ShareEnding>(dryRun ? `${path}?dry_run=true` : path, { method: "DELETE" });
  },
};
