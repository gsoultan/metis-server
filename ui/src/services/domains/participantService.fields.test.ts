import { afterEach, describe, expect, test } from "bun:test";
import { participantService } from "./participantService";
import { stubFetch } from "../shared/stubbedFetch";

describe("participantService organization person fields", () => {
  let restore = () => {};
  afterEach(() => restore());

  test("lists the organization's fields from the organization", async () => {
    const stub = stubFetch({ fields: [{ key: "grade", label: "Grade", kind: "text" }] });
    restore = stub.restore;
    const fields = await participantService.listOrganizationPersonFields("org 1");
    const url = new URL(stub.sent[0].url, "http://stub.invalid");
    expect(url.pathname).toEndWith("/organizations/org%201/person-fields");
    expect(fields.map((field) => field.key)).toEqual(["grade"]);
  });

  test("saves a field under its key, leaving visibility out unless it changes", async () => {
    const stub = stubFetch({ field: { key: "location", label: "Location", kind: "text", position: 2 } });
    restore = stub.restore;
    const saved = await participantService.saveOrganizationPersonField("org-1", { key: "location", label: "Location", kind: "text" });
    const url = new URL(stub.sent[0].url, "http://stub.invalid");
    expect(url.pathname).toEndWith("/organizations/org-1/person-fields/location");
    expect(stub.sent[0].method).toBe("PUT");
    expect(stub.sent[0].body).toEqual({ label: "Location", kind: "text", options: [], position: 0 });
    expect(saved?.position).toBe(2);
  });

  test("deletes a field and raises the server's refusal", async () => {
    ({ restore } = stubFetch({ error: "not found: this organization has no person field \"grade\"" }, 404));
    await expect(participantService.deleteOrganizationPersonField("org-1", "grade")).rejects.toThrow("no person field");
  });
});
