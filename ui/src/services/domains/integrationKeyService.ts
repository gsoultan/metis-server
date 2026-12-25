import type { IntegrationKey, MadeIntegrationKey } from "../../domain/integrationKeys";
import { requestJSON } from "../shared/rest";

/** What a new key is made with. No expiry makes a key that never expires. */
export interface NewIntegrationKey {
  name: string;
  roles: string[];
  expires_at?: string;
}

/**
 * The organization's integration API keys, the ones its own programs call
 * Metis with. Every call is for the organization the app is working in (the
 * X-Organization-ID header), and only its administrators may make them.
 *
 * Served by metis-server when the engine runs in its process. With an engine
 * elsewhere (METIS_ENGINE_URL) nothing serves them and they answer 404.
 */
export const integrationKeyService = {
  async list(signal?: AbortSignal) {
    const data = await requestJSON<{ keys?: IntegrationKey[] }>("/integration-keys", { signal });
    return data.keys ?? [];
  },

  /** Makes a key. The answer's token is the key itself, shown this once. */
  create(key: NewIntegrationKey, signal?: AbortSignal) {
    return requestJSON<MadeIntegrationKey>("/integration-keys", { method: "POST", body: key, signal });
  },

  /** Stops a key working, at once. */
  async revoke(id: string, signal?: AbortSignal) {
    await requestJSON<Record<string, never>>(`/integration-keys/${encodeURIComponent(id)}`, {
      method: "DELETE",
      signal,
    });
  },
};
