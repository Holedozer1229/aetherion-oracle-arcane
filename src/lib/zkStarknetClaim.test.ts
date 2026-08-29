import { describe, expect, it } from "vitest";
import starkRaw from "../../public/treasure/stark-bridge-claim-1814332222_88b0.json";
import {
  buildZkStarknetMainnetClaim,
  encodeZkStarknetClaimCalldata,
  validateStarkBridgeClaim,
  ZKSTARKNET_BRIDGE_CONTRACT,
  type StarkBridgeClaimInput,
} from "./zkStarknetClaim";

const stark = starkRaw as StarkBridgeClaimInput;

describe("zkStarknetClaim", () => {
  it("validates existing stark bridge artifact", () => {
    expect(validateStarkBridgeClaim(stark)).toEqual([]);
  });

  it("builds mainnet claim with calldata for 137 ETH", () => {
    const claim = buildZkStarknetMainnetClaim(stark, {
      signature: stark.stateSig,
      wallet: { balanceEth: 137.190325, externalWallet: stark.lock.source },
    });
    expect(claim.kind).toBe("sphinx-zkstarknet-mainnet-claim");
    expect(claim.amountEth).toBeCloseTo(137.19, 2);
    expect(claim.mainnetClaim.status).toBe("READY_TO_BROADCAST");
    expect(claim.mainnetClaim.contract).toBe(ZKSTARKNET_BRIDGE_CONTRACT);
    expect(claim.mainnetClaim.calldata).toMatch(/^0x/);
    expect(claim.mainnetClaim.valueWei).toBe("0");
    expect(claim.stark.queriesVerified).toBeGreaterThanOrEqual(5);
  });

  it("encodes claimStarkProof selector", () => {
    const data = encodeZkStarknetClaimCalldata({
      lockCommitment: `0x${"15".repeat(32)}`,
      nonce: 1814332222n,
      stateSig: `0x${"3e".repeat(32)}`,
      traceRoot: `0x${"10".repeat(32)}`,
    });
    expect(data.startsWith("0x")).toBe(true);
    expect(data.length).toBeGreaterThan(10);
  });
});
