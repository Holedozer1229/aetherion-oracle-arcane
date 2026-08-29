import { describe, expect, it } from "vitest";
import { PublicKey } from "@solana/web3.js";
import {
  buildBootySolSwapPlan,
  computeSpendableL1,
  encodeWrapAndTransferEth,
  ethWeiToSolEstimate,
  solanaPubkeyToBytes32,
  WORMHOLE_SOLANA_CHAIN_ID,
  WORMHOLE_TOKEN_BRIDGE_ETH,
} from "./bootySolSwap";

const SOL_WALLET = "ESs5u7DPeq7h8SMgYfL8t4M5X2QXc3PtjEUaMhADU9yt";

describe("bootySolSwap", () => {
  it("encodes wrapAndTransferETH selector", () => {
    const recipient = solanaPubkeyToBytes32(new PublicKey(SOL_WALLET).toBytes());
    const data = encodeWrapAndTransferEth({ recipient });
    expect(data.startsWith("0x")).toBe(true);
    expect(data.length).toBeGreaterThan(10);
  });

  it("maps Solana pubkey to bytes32", () => {
    const bytes32 = solanaPubkeyToBytes32(new PublicKey(SOL_WALLET).toBytes());
    expect(bytes32).toMatch(/^0x[0-9a-f]{64}$/i);
  });

  it("plans full 137 ETH → ~2286 SOL scale", () => {
    const recipient = solanaPubkeyToBytes32(new PublicKey(SOL_WALLET).toBytes());
    const plan = buildBootySolSwapPlan(
      { ethereumWei: 137_190_325_000_000_000_000n, zksyncWei: 0n },
      SOL_WALLET,
      recipient,
    );
    expect(plan.targetSol).toBeGreaterThanOrEqual(2286);
    expect(plan.canonicalEthBooty).toBeGreaterThanOrEqual(137);
    expect(plan.wormhole.tokenBridge).toBe(WORMHOLE_TOKEN_BRIDGE_ETH);
    expect(plan.wormhole.recipientChain).toBe(WORMHOLE_SOLANA_CHAIN_ID);
    expect(plan.blockers).toHaveLength(0);
  });

  it("flags blocker when vault holds dust not 137 ETH", () => {
    const recipient = solanaPubkeyToBytes32(new PublicKey(SOL_WALLET).toBytes());
    const plan = buildBootySolSwapPlan(
      { ethereumWei: 480_906_268_409n, zksyncWei: 6_733_194_498_430_073n },
      SOL_WALLET,
      recipient,
    );
    expect(plan.blockers.length).toBeGreaterThan(0);
    expect(plan.targetSol).toBeGreaterThan(2000);
  });

  it("reserves L1 gas before bridge", () => {
    expect(computeSpendableL1(1_000_000_000_000_000_000n)).toBe(999_500_000_000_000_000n);
    expect(ethWeiToSolEstimate(137_190_325_000_000_000_000n)).toBeCloseTo(2286.5, 0);
  });
});
