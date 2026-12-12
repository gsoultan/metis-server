import { afterEach, describe, expect, test } from "bun:test";
import { machineService } from "./machineService";
import { stubFetch } from "../shared/stubbedFetch";

describe("machineService", () => {
  let restore = () => {};
  afterEach(() => restore());

  // The engine reads a JSON object; a body encoded twice arrives as a JSON
  // string and is refused with "cannot unmarshal string".
  test("makeJoin sends the role as a JSON object", async () => {
    let sent;
    ({ sent, restore } = stubFetch({ id: "j1", code: "c1" }));
    await machineService.makeJoin("all");
    expect(sent).toHaveLength(1);
    expect(sent[0].method).toBe("POST");
    expect(sent[0].body).toEqual({ role: "all" });
  });

  test("changeRole sends the role as a JSON object", async () => {
    let sent;
    ({ sent, restore } = stubFetch({}));
    await machineService.changeRole("m1", "worker");
    expect(sent[0].url).toEndWith("/machines/m1/role");
    expect(sent[0].body).toEqual({ role: "worker" });
  });
});
