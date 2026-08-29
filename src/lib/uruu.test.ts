import { describe, it, expect } from "vitest";
import { URUU_ADDRESS, URUU_EXPLORER, URUU_STATUS, URUU_WRAP_STATUS, uruuShort } from "./uruu";

describe("uruu", () => {
  it("points at the live zkSync Era contract", () => {
    expect(URUU_ADDRESS).toBe("0x5B6C9d85465Cc6FFe84039183872239657D90208");
    expect(URUU_EXPLORER).toContain(URUU_ADDRESS);
    expect(URUU_STATUS).toBe("Live");
    expect(URUU_WRAP_STATUS).toBe("Not live");
    expect(uruuShort).toMatch(/^0x5B6C…0208$/);
  });
});
