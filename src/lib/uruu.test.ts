import { describe, it, expect } from "vitest";
import {
  URUU_ADDRESS,
  URUU_EXPLORER,
  URUU_STATUS,
  URUU_WRAP_STATUS,
  parseUruuTokenMeta,
  formatTokenUnits,
  uruuShort,
} from "./uruu";

describe("uruu", () => {
  it("points at the live zkSync Era contract", () => {
    expect(URUU_ADDRESS).toBe("0x5B6C9d85465Cc6FFe84039183872239657D90208");
    expect(URUU_EXPLORER).toContain(URUU_ADDRESS);
    expect(URUU_STATUS).toBe("Live");
    expect(URUU_WRAP_STATUS).toBe("Not live");
    expect(uruuShort).toMatch(/^0x5B6C…0208$/);
  });

  it("parses Blockscout token metadata", () => {
    const meta = parseUruuTokenMeta({
      name: "Camelot Excalibur URUU",
      symbol: "URUU",
      decimals: "18",
      total_supply: "100000000000000000000000000",
      holders_count: "1",
      reputation: "ok",
    });
    expect(meta.name).toBe("Camelot Excalibur URUU");
    expect(meta.symbol).toBe("URUU");
    expect(meta.decimals).toBe(18);
    expect(meta.totalSupply).toBe("100,000,000");
    expect(meta.holdersCount).toBe(1);
    expect(meta.reputation).toBe("ok");
  });

  it("formats base-unit supply strings", () => {
    expect(formatTokenUnits("1000000000000000000", 18)).toBe("1");
    expect(formatTokenUnits("1500000000000000000", 18)).toBe("1.5");
  });
});
