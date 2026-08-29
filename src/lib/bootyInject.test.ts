import { describe, expect, it } from "vitest";
import { buildInjectStatus, bootyWeiString, encodeBridgeConstructor } from "./bootyInject";
import { CLAIM_TX_VALUE_WEI } from "./zkStarknetClaim";

describe("bootyInject", () => {
  it("documents claimStarkProof value 0 release path", () => {
    const status = buildInjectStatus({ stateSig: `0x${"3e".repeat(32)}` });
    expect(status.canonicalEthBooty).toBeGreaterThanOrEqual(137);
    expect(status.bootyWei).toBe(bootyWeiString());
    expect(status.steps.some((s) => /value 0/i.test(s))).toBe(true);
    expect(status.blockers.some((b) => /inject:booty/i.test(b))).toBe(true);
    expect(CLAIM_TX_VALUE_WEI).toBe("0");
  });

  it("encodes constructor with stateSig + vault + booty", () => {
    const data = encodeBridgeConstructor(
      `0x${"60".repeat(20)}`,
      `0x${"3e".repeat(32)}`,
    );
    expect(data.startsWith("0x")).toBe(true);
    expect(data.length).toBeGreaterThan(80);
  });
});
