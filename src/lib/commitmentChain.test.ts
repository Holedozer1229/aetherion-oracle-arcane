import { describe, expect, it } from "vitest";
import { CANONICAL_BOOTY_ETH } from "./pirateTreasureFunding";
import { SKYNT_LEDGER_ADDR } from "./zkStarknetClaim";
import {
  POSTED_AIR_TRACE,
  POSTED_L2_STATE_SIG,
  buildCommitmentChain,
} from "./commitmentChain";

describe("commitmentChain", () => {
  it("records the posted console and keeps 137 ETH off L1", () => {
    const c = buildCommitmentChain();
    expect(c.air.satisfied).toBe("12/12");
    expect(c.air.rows).toHaveLength(POSTED_AIR_TRACE.length);
    expect(c.air.rows.every((r) => r.ok)).toBe(true);
    expect(c.solvency.canonicalEth).toBe(CANONICAL_BOOTY_ETH);
    expect(c.solvency.onL1).toBe(false);
    expect(c.skyntSource).toBe(SKYNT_LEDGER_ADDR);
    expect(c.l2StateSignature).toBe(POSTED_L2_STATE_SIG);
    expect(c.vsStarkClaim.stateSigMatches).toBe(true);
    expect(c.vsStarkClaim.lockMatchesAug10Claim).toBe(false);
    expect(c.honesty.doesNotMint137Eth).toBe(true);
  });
});
