import { describe, expect, it } from "vitest";
import { CANONICAL_BOOTY_ETH, ETH_USD_ORACLE, TREASURE_VAULT } from "./pirateTreasureFunding";
import { SKYNT_SOURCE_WALLET } from "./zkStarknetClaim";
import {
  HORIZON_TAIL_RATIO,
  REDEEM_GAS_UNITS,
  SOLANA_DERIVED_EVM,
  SOLANA_DEPLOY_WALLET,
  ZKSYNC_L1_DUST_ETH,
  buildAttractorMap,
  buildHorizonStatus,
  classifyHorizonCandidate,
  emptyHorizonStatus,
  findOwnEmitterSequenceGaps,
  isOwnAddress,
  isRedeemedOperation,
  parseScanOperation,
  planOwnRedeem,
  rankReverseEntropy,
  redeemCostWei,
  scoreHorizon,
  transferValueWei,
  type HorizonCandidate,
} from "./wormholeEventHorizon";

const STRANGER = "0x1111111111111111111111111111111111111111";
const COST = 1_000_000_000_000n; // 0.000001 ETH

function candidate(partial: Partial<HorizonCandidate> & { id: string }): HorizonCandidate {
  return {
    emitter: STRANGER,
    recipient: STRANGER,
    valueWei: 10n ** 16n,
    redeemCostWei: COST,
    redeemed: false,
    attestationComplete: true,
    portalWrapped: false,
    ...partial,
  };
}

describe("wormholeEventHorizon scorer", () => {
  it("sits on the event horizon when leftover/value is in the tail", () => {
    const value = 4n * COST; // leftover ratio = 0.75 — above tail
    const fat = scoreHorizon(value, COST);
    expect(fat.scoreWei).toBe(3n * COST);
    expect(fat.onHorizon).toBe(false);

    const edgeValue = COST + COST / 10n; // leftover ≈ 9%
    const edge = scoreHorizon(edgeValue, COST);
    expect(edge.scoreWei).toBeGreaterThan(0n);
    expect(edge.leftoverRatio).not.toBeNull();
    expect(edge.leftoverRatio!).toBeLessThanOrEqual(HORIZON_TAIL_RATIO);
    expect(edge.onHorizon).toBe(true);
  });

  it("is not on the horizon when leftover ≤ redeem cost", () => {
    expect(scoreHorizon(COST, COST).onHorizon).toBe(false);
    expect(scoreHorizon(COST - 1n, COST).scoreWei).toBe(-1n);
    expect(scoreHorizon(0n, COST).leftoverRatio).toBeNull();
  });

  it("never harvests a stranger, even on the horizon tail", () => {
    const score = classifyHorizonCandidate(
      candidate({
        id: "stranger-tail",
        valueWei: COST + COST / 20n,
      }),
    );
    expect(score.harvestable).toBe(false);
    expect(score.harvestClass).toBe("inventory_only");
    expect(score.reason).toMatch(/stranger/);
  });

  it("harvests only when we are the recipient and leftover > fee", () => {
    const own = classifyHorizonCandidate(
      candidate({
        id: "own-in",
        emitter: STRANGER,
        recipient: TREASURE_VAULT,
        valueWei: 10n ** 16n,
      }),
    );
    expect(own.ownRecipient).toBe(true);
    expect(own.harvestable).toBe(true);
    expect(own.harvestClass).toBe("harvestable");

    const outbound = classifyHorizonCandidate(
      candidate({
        id: "own-out",
        emitter: SKYNT_SOURCE_WALLET,
        recipient: STRANGER,
        fromAddress: SKYNT_SOURCE_WALLET,
      }),
    );
    expect(outbound.ownUnredeemed).toBe(true);
    expect(outbound.harvestable).toBe(false);
    expect(outbound.reason).toMatch(/stranger recipient/);
  });

  it("ranks reverse-entropy: horizon tail first, then other own leftover", () => {
    const ranked = rankReverseEntropy([
      candidate({
        id: "fat-own",
        recipient: TREASURE_VAULT,
        valueWei: 10n ** 18n,
      }),
      candidate({
        id: "edge-own",
        recipient: SOLANA_DERIVED_EVM,
        valueWei: COST + COST / 8n,
      }),
      candidate({
        id: "stranger",
        valueWei: COST + 1n,
      }),
      candidate({
        id: "outbound",
        emitter: TREASURE_VAULT,
        fromAddress: TREASURE_VAULT,
        recipient: STRANGER,
        valueWei: 10n ** 16n,
      }),
    ]);
    expect(ranked[0].id).toBe("edge-own");
    expect(ranked[0].score.onHorizon).toBe(true);
    expect(ranked.map((r) => r.id)).toContain("fat-own");
    expect(ranked.map((r) => r.id)).toContain("outbound");
    expect(ranked.map((r) => r.id)).not.toContain("stranger");
  });

  it("flags own emitter sequence gaps only", () => {
    const gaps = findOwnEmitterSequenceGaps([
      { emitter: TREASURE_VAULT, sequence: "1", sourceChain: 2 },
      { emitter: TREASURE_VAULT, sequence: "4", sourceChain: 2 },
      { emitter: STRANGER, sequence: "1", sourceChain: 2 },
      { emitter: STRANGER, sequence: "9", sourceChain: 2 },
    ]);
    expect(gaps).toHaveLength(1);
    expect(gaps[0].emitter.toLowerCase()).toBe(TREASURE_VAULT.toLowerCase());
    expect(gaps[0].missing).toEqual(["2", "3"]);
  });
});

describe("wormholeEventHorizon fail-closed plan", () => {
  const harvestableOwn = candidate({
    id: "vault-in",
    recipient: TREASURE_VAULT,
    valueWei: 10n ** 16n,
  });

  it("stays dry-run by default", () => {
    const plan = planOwnRedeem(harvestableOwn, { live: false, vaaPresent: true, signerAddress: TREASURE_VAULT });
    expect(plan.executable).toBe(false);
    expect(plan.blocker).toBe("dry_run_default");
    expect(plan.harvestable).toBe(true);
  });

  it("fail-closes live without own signer or VAA", () => {
    expect(
      planOwnRedeem(harvestableOwn, { live: true, signerAddress: STRANGER, vaaPresent: true }).blocker,
    ).toBe("signer_missing_or_not_own");
    expect(
      planOwnRedeem(harvestableOwn, { live: true, signerAddress: TREASURE_VAULT, vaaPresent: false }).blocker,
    ).toBe("vaa_bytes_missing");
  });

  it("never plans a stranger redeem even when live", () => {
    const plan = planOwnRedeem(candidate({ id: "nope", valueWei: 10n ** 18n }), {
      live: true,
      signerAddress: TREASURE_VAULT,
      vaaPresent: true,
    });
    expect(plan.action).toBe("skip");
    expect(plan.executable).toBe(false);
  });
});

describe("wormholeEventHorizon scan parse + status", () => {
  it("treats missing targetChain as unredeemed", () => {
    expect(isRedeemedOperation({ sourceChain: { status: "confirmed" } })).toBe(false);
    expect(
      isRedeemedOperation({
        targetChain: { status: "completed", transaction: { txHash: "0xabc" } },
      }),
    ).toBe(true);
  });

  it("does not invent 137 ETH from a Scan payload", () => {
    const wei = transferValueWei({
      data: { usdAmount: "17.81", symbol: "USDC" },
      content: { standarizedProperties: { amount: "17810000", normalizedDecimals: 6 } },
    });
    expect(wei).toBeLessThan(10n ** 17n);
    expect(Number(wei) / 1e18 * ETH_USD_ORACLE).toBeCloseTo(17.81, 1);
  });

  it("parses a Portal op and marks public attractor inventory_only", () => {
    const op = {
      id: "2/aa/1",
      emitterChain: 2,
      emitterAddress: { native: STRANGER, hex: STRANGER.replace("0x", "").padStart(64, "0") },
      sequence: "1",
      content: {
        standarizedProperties: {
          appIds: ["PORTAL_TOKEN_BRIDGE"],
          toAddress: STRANGER,
          fromAddress: STRANGER,
          amount: "100000000",
          normalizedDecimals: 8,
        },
        payload: { amount: "100000000" },
      },
      data: { symbol: "WETH", usdAmount: "1.25" },
      sourceChain: { status: "confirmed", from: STRANGER, chainId: 2 },
    };
    const parsed = parseScanOperation(op, COST);
    expect(parsed.portalWrapped).toBe(true);
    expect(parsed.redeemed).toBe(false);
    const map = buildAttractorMap({ sampled: [parsed], governorEnqueuedCount: 0 });
    expect(map.label).toBe("inventory_only");
    expect(map.harvestable).toBe(false);
    expect(map.unredeemedCount).toBe(1);
  });

  it("fail-closes the status when Wormhole Scan is down", () => {
    const status = emptyHorizonStatus({ apiOk: false, apiError: "403" });
    expect(status.api.failClosed).toBe(true);
    expect(status.ownHarvestable).toEqual([]);
    expect(status.honesty.cannotFundCanonicalBooty).toBe(true);
    expect(status.honesty.canonicalBootyEth).toBe(CANONICAL_BOOTY_ETH);
    expect(status.honesty.zkSyncLeftoverEth).toBe(ZKSYNC_L1_DUST_ETH);
  });

  it("reports no own harvest when Scan returns empty for our wallets", () => {
    const status = buildHorizonStatus({
      mode: "dry-run",
      ownOps: [],
      publicOps: [
        {
          id: "public-1",
          emitterAddress: { native: STRANGER },
          content: {
            standarizedProperties: {
              appIds: ["PORTAL_TOKEN_BRIDGE"],
              toAddress: STRANGER,
              amount: "10000000",
              normalizedDecimals: 8,
            },
          },
          data: { symbol: "WETH", usdAmount: "0.03" },
          sourceChain: { status: "confirmed" },
        },
      ],
      redeemCostWei: redeemCostWei(50_000_000n),
      l1WeiPerGas: 50_000_000n,
      gasSource: "live",
      apiOk: true,
    });
    expect(status.honesty.ownUnredeemedFound).toBe(false);
    expect(status.honesty.ownHarvestableFound).toBe(false);
    expect(status.attractorMap.harvestable).toBe(false);
    expect(status.attractorMap.sampledOperations).toBe(1);
    expect(status.note).toMatch(/inventory_only/);
    expect(REDEEM_GAS_UNITS).toBe(180_000n);
  });

  it("recognizes own EVM and Solana addresses", () => {
    expect(isOwnAddress(TREASURE_VAULT.toLowerCase())).toBe(true);
    expect(isOwnAddress(SKYNT_SOURCE_WALLET)).toBe(true);
    expect(isOwnAddress(SOLANA_DEPLOY_WALLET)).toBe(true);
    expect(isOwnAddress(STRANGER)).toBe(false);
  });
});
