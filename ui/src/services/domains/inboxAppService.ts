import type { InboxApp, InboxAppDraft, MadeInboxApp, PersonalKeyPolicy } from "../../domain/inboxApps";
import { requestJSON } from "../shared/rest";

/**
 * The organization's inbox apps, and its rule for its people's own keys.
 * Every call is for the organization the app is working in (the
 * X-Organization-ID header), and only its administrators may make them.
 *
 * Served by the engine. One older than inbox apps answers 404.
 */
export const inboxAppService = {
  async list(signal?: AbortSignal) {
    const data = await requestJSON<{ apps?: InboxApp[] }>("/inbox-apps", { signal });
    return data.apps ?? [];
  },

  /** Makes an app. The answer's token is its key, shown this once. */
  create(draft: InboxAppDraft, signal?: AbortSignal) {
    return requestJSON<MadeInboxApp>("/inbox-apps", { method: "POST", body: draft, signal });
  },

  /** Makes a second key for an app, with the same settings; the old one works until it is revoked. */
  rotate(id: string, expiresAt?: string, signal?: AbortSignal) {
    return requestJSON<MadeInboxApp>(`/inbox-apps/${encodeURIComponent(id)}/rotate`, {
      method: "POST",
      body: expiresAt ? { expires_at: expiresAt } : {},
      signal,
    });
  },

  /** Stops an app's key working, at once. */
  async revoke(id: string, signal?: AbortSignal) {
    await requestJSON<Record<string, never>>(`/inbox-apps/${encodeURIComponent(id)}`, { method: "DELETE", signal });
  },

  async personalKeyPolicy(signal?: AbortSignal) {
    const data = await requestJSON<{ policy?: PersonalKeyPolicy }>("/inbox-apps/personal-keys", { signal });
    return data.policy ?? { keys_on: true, max_days: 30 };
  },

  async setPersonalKeyPolicy(policy: Pick<PersonalKeyPolicy, "keys_on" | "max_days">, signal?: AbortSignal) {
    const data = await requestJSON<{ policy?: PersonalKeyPolicy }>("/inbox-apps/personal-keys", {
      method: "PUT",
      body: policy,
      signal,
    });
    return data.policy ?? policy;
  },
};
