import { afterEach, describe, expect, it } from "bun:test";
import { integrationKeyService } from "./integrationKeyService";
import { API_BASE_URL } from "../shared/config";
import { RequestError } from "../shared/rest";
import { stubFetch } from "../shared/stubbedFetch";

describe("integration keys", () => {
  let restore = () => {};
  afterEach(() => restore());

  it("lists the organization's keys, and none when the server lists none", async () => {
    const stub = stubFetch({});
    restore = stub.restore;

    expect(await integrationKeyService.list()).toEqual([]);
    expect(stub.sent[0].url).toBe(`${API_BASE_URL}/integration-keys`);
  });

  it("makes a key with its name, roles and expiry, and answers the key itself", async () => {
    const stub = stubFetch({ id: "k1", name: "erp", prefix: "mik_abcdefgh", roles: ["USER"], token: "mik_secret" });
    restore = stub.restore;

    const made = await integrationKeyService.create({ name: "erp", roles: ["USER"], expires_at: "2027-03-24T04:00:00.000Z" });

    expect(made.token).toBe("mik_secret");
    expect(stub.sent[0].method).toBe("POST");
    expect(stub.sent[0].body).toEqual({ name: "erp", roles: ["USER"], expires_at: "2027-03-24T04:00:00.000Z" });
  });

  it("revokes a key by its id", async () => {
    const stub = stubFetch({});
    restore = stub.restore;

    await integrationKeyService.revoke("k/1");

    expect(stub.sent[0]).toMatchObject({ method: "DELETE", url: `${API_BASE_URL}/integration-keys/k%2F1` });
  });

  it("passes the server's refusal on with its status", async () => {
    const stub = stubFetch({ error: "only an administrator of the organization manages its integration API keys" }, 403);
    restore = stub.restore;

    const failure = await integrationKeyService.list().catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(RequestError);
    expect((failure as RequestError).status).toBe(403);
  });
});
