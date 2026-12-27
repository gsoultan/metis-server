import { requestJSON } from "../shared/rest";
import { raiseIfRefused } from "../raise";
import type { PositionInput, Unit, UnitMember, WorkRole } from "../../domain/units";

/** An organization's People, at the path every call here starts from. */
const org = (organizationId: string, rest: string) =>
  `/organizations/${encodeURIComponent(organizationId)}${rest}`;

/** A new unit. */
export interface NewUnit {
  name: string;
  kind?: string;
  description?: string;
  parent_id?: string;
}

/** A new name, a move or a new type for a unit; set one of parent_id and to_top to move it. */
export interface UnitChange {
  /** Renames the unit. Its old name is kept, so steps that name it still reach it. */
  name?: string;
  kind?: string;
  parent_id?: string;
  to_top?: boolean;
}

/**
 * The organization's units, the positions people hold in them, and the work
 * roles people hold. These belong to the organization, not to one project, so
 * every project of it sees the same units.
 */
export const unitService = {
  async listUnits(organizationId: string, signal?: AbortSignal): Promise<Unit[]> {
    const data = await requestJSON<{ groups?: Unit[]; err?: string }>(org(organizationId, "/people-groups"), { signal });
    return raiseIfRefused(data).groups ?? [];
  },

  async createUnit(organizationId: string, unit: NewUnit): Promise<Unit | undefined> {
    const data = await requestJSON<{ group?: Unit; err?: string }>(org(organizationId, "/people-groups"), {
      method: "POST",
      body: unit,
    });
    return raiseIfRefused(data).group;
  },

  async changeUnit(organizationId: string, unitId: string, change: UnitChange): Promise<Unit | undefined> {
    const data = await requestJSON<{ group?: Unit; err?: string }>(
      org(organizationId, `/people-groups/${encodeURIComponent(unitId)}`),
      { method: "PATCH", body: change },
    );
    return raiseIfRefused(data).group;
  },

  async deleteUnit(organizationId: string, unitId: string): Promise<void> {
    const data = await requestJSON<{ err?: string }>(org(organizationId, `/people-groups/${encodeURIComponent(unitId)}`), {
      method: "DELETE",
    });
    raiseIfRefused(data);
  },

  async listMembers(organizationId: string, unitId: string, signal?: AbortSignal): Promise<UnitMember[]> {
    const data = await requestJSON<{ members?: UnitMember[]; err?: string }>(
      org(organizationId, `/people-groups/${encodeURIComponent(unitId)}/members`),
      { signal },
    );
    return raiseIfRefused(data).members ?? [];
  },

  async setPosition(organizationId: string, unitId: string, personId: string, position: PositionInput): Promise<void> {
    const data = await requestJSON<{ err?: string }>(
      org(organizationId, `/people-groups/${encodeURIComponent(unitId)}/members/${encodeURIComponent(personId)}`),
      { method: "PUT", body: position },
    );
    raiseIfRefused(data);
  },

  async endPosition(organizationId: string, unitId: string, personId: string): Promise<void> {
    const data = await requestJSON<{ err?: string }>(
      org(organizationId, `/people-groups/${encodeURIComponent(unitId)}/members/${encodeURIComponent(personId)}`),
      { method: "DELETE" },
    );
    raiseIfRefused(data);
  },

  async listRoles(organizationId: string, signal?: AbortSignal): Promise<WorkRole[]> {
    const data = await requestJSON<{ roles?: WorkRole[]; err?: string }>(org(organizationId, "/people-roles"), { signal });
    return raiseIfRefused(data).roles ?? [];
  },

  async createRole(organizationId: string, name: string, description: string): Promise<WorkRole | undefined> {
    const data = await requestJSON<{ role?: WorkRole; err?: string }>(org(organizationId, "/people-roles"), {
      method: "POST",
      body: { name, description },
    });
    return raiseIfRefused(data).role;
  },

  async changeRole(organizationId: string, roleId: string, change: { name?: string; description?: string }): Promise<WorkRole | undefined> {
    const data = await requestJSON<{ role?: WorkRole; err?: string }>(
      org(organizationId, `/people-roles/${encodeURIComponent(roleId)}`),
      { method: "PATCH", body: change },
    );
    return raiseIfRefused(data).role;
  },

  async deleteRole(organizationId: string, roleId: string): Promise<void> {
    const data = await requestJSON<{ err?: string }>(org(organizationId, `/people-roles/${encodeURIComponent(roleId)}`), {
      method: "DELETE",
    });
    raiseIfRefused(data);
  },

  async setPersonRoles(organizationId: string, personId: string, roles: string[]): Promise<string[]> {
    const data = await requestJSON<{ roles?: string[]; err?: string }>(
      org(organizationId, `/people/${encodeURIComponent(personId)}/roles`),
      { method: "PUT", body: { roles } },
    );
    return raiseIfRefused(data).roles ?? [];
  },
};
