import { afterEach, describe, expect, test } from "bun:test";
import { platformService } from "./platformService";
import { stubFetch } from "../shared/stubbedFetch";

describe("platformService", () => {
  let restore = () => {};
  afterEach(() => restore());

  test("suspend sends the reason as a JSON object", async () => {
    let sent;
    ({ sent, restore } = stubFetch({}));
    await platformService.suspend("o1", "unpaid");
    expect(sent[0].method).toBe("POST");
    expect(sent[0].body).toEqual({ reason: "unpaid" });
  });

  test("deleteOrganization sends the typed name as a JSON object", async () => {
    let sent;
    ({ sent, restore } = stubFetch({}));
    await platformService.deleteOrganization("o1", "Acme");
    expect(sent[0].method).toBe("DELETE");
    expect(sent[0].body).toEqual({ confirm_name: "Acme" });
  });
});
