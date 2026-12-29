import { requestJSON } from "../shared/rest";
import type { UnitShare, UnitShareEnding, UnitShares } from "../../domain/unitShares";

const organizationPath = (organizationId: string, rest: string) =>
  `/organizations/${encodeURIComponent(organizationId)}${rest}`;

/** The units an organization shares with others, and the units others share with it. */
export const unitShareService = {
  async listUnitShares(organizationId: string, signal?: AbortSignal): Promise<UnitShares> {
    const response = await requestJSON<Partial<UnitShares>>(organizationPath(organizationId, "/unit-shares"), { signal });
    return { outgoing: response.outgoing ?? [], incoming: response.incoming ?? [] };
  },

  async shareUnit(organizationId: string, unitId: string, toOrganizationId: string) {
    const response = await requestJSON<{ share: UnitShare }>(
      organizationPath(organizationId, `/people-groups/${encodeURIComponent(unitId)}/shares`),
      { method: "POST", body: { organization_id: toOrganizationId } },
    );
    return response.share;
  },

  async acceptUnitShare(organizationId: string, shareId: string) {
    const response = await requestJSON<{ share: UnitShare }>(
      organizationPath(organizationId, `/unit-shares/${encodeURIComponent(shareId)}/accept`),
      { method: "POST" },
    );
    return response.share;
  },

  /** Ends a unit share; a dry run says what the receiving organization would lose. */
  async endUnitShare(organizationId: string, shareId: string, dryRun: boolean) {
    const path = organizationPath(organizationId, `/unit-shares/${encodeURIComponent(shareId)}`);
    return requestJSON<UnitShareEnding>(dryRun ? `${path}?dry_run=true` : path, { method: "DELETE" });
  },
};
