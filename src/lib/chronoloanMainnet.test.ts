import { describe, expect, it } from "vitest";
import {
  MIN_OPERATOR_GAS_WEI,
  buildBootstrapSequence,
  buildChronoloanMainnet,
} from "./chronoloanMainnet";
import { buildDeployAutoscalePlan, DEPLOY_GAS_UNITS, gasCostWei } from "./deployAllWindfall";
import { LAST_VACUUM_NET_WEI } from "./engineSelfFund";

describe("chronoloanMainnet bootstrap", () => {
  const l1WeiPerGas = 45_183_004n;
  const vacuumGas = gasCostWei(DEPLOY_GAS_UNITS.vacuumSweep, l1WeiPerGas);

  it("fail-closes with exact seed when operator empty", () => {
    const r = buildBootstrapSequence({
      operatorWei: 0n,
      vaultZkWei: 6_664_630_444_351_097n,
      aggregateDustWei: BigInt(LAST_VACUUM_NET_WEI),
      gasPerPassWei: vacuumGas,
      signerPresent: true,
      signerIsVault: false,
    });
    expect(r.verdict).toBe("SEED_NEEDED");
    expect(r.seedNeededWei).toBe(MIN_OPERATOR_GAS_WEI.toString());
    expect(r.blockers.some((b) => /vault|Signer/i.test(b))).toBe(true);
  });

  it("sequences windfall → log-dust → zk → vacuum → consolidate", () => {
    const r = buildBootstrapSequence({
      operatorWei: MIN_OPERATOR_GAS_WEI + 1n,
      vaultZkWei: 0n,
      aggregateDustWei: BigInt(LAST_VACUUM_NET_WEI),
      gasPerPassWei: vacuumGas,
      signerPresent: true,
      signerIsVault: true,
    });
    expect(r.steps.map((s) => s.id)).toEqual([
      "detect-keys",
      "windfall-hunt",
      "log-dust-multipass",
      "zksync-withdraw",
      "vacuum",
      "consolidate",
    ]);
    expect(r.verdict).toBe("READY");
  });
});

describe("deploy autoscale math", () => {
  const l1WeiPerGas = 45_183_004n;
  const bridgeGas = gasCostWei(DEPLOY_GAS_UNITS.bridgeDeploy, l1WeiPerGas);
  const excalGas = gasCostWei(DEPLOY_GAS_UNITS.excalCreate2, l1WeiPerGas);

  it("scales deploy batch from available gas", () => {
    const partial = buildDeployAutoscalePlan({
      operatorL1Wei: bridgeGas,
      l1WeiPerGas,
      extractionPasses: 3,
      bridgeHasCode: false,
      excalHasCode: false,
    });
    expect(partial.deployBatchSize).toBe(1);
    expect(partial.deployStepsIncluded).toEqual(["sphinx-bridge"]);

    const full = buildDeployAutoscalePlan({
      operatorL1Wei: bridgeGas + excalGas + 1_000_000n,
      l1WeiPerGas,
      extractionPasses: 5,
      bridgeHasCode: false,
      excalHasCode: false,
    });
    expect(full.deployBatchSize).toBe(2);
    expect(full.deployStepsIncluded).toContain("excal-create2");
    expect(full.extractionPasses).toBe(5);
  });

  it("includes gas estimation backoff retries", () => {
    const plan = buildDeployAutoscalePlan({
      operatorL1Wei: 0n,
      l1WeiPerGas,
      extractionPasses: 1,
      bridgeHasCode: false,
      excalHasCode: false,
    });
    expect(plan.gasEstimationRetries.backoffMs).toEqual([4_000, 8_000, 16_000, 32_000]);
    expect(plan.gasEstimationRetries.maxAttempts).toBe(5);
  });
});

describe("chronoloanMainnet phase gates", () => {
  const base = {
    mode: "dry-run" as const,
    operatorAddress: "0xf8F395CEb5D866ecc94c7b1685A22432ef7F47d6",
    operatorL1Wei: 0n,
    vaultL1Wei: 4_799_693_119_737n,
    vaultZkWei: 6_664_630_444_351_097n,
    skyntL1Wei: 155_757_356_182_537n,
    vacuumStockWei: BigInt(LAST_VACUUM_NET_WEI),
    l1WeiPerGas: 45_183_004n,
    zkWeiPerGas: 45_250_000n,
    signerPresent: true,
    signerIsVault: false,
    signerSource: "solana_keypair" as const,
    solanaKeypairPresent: true,
    bridgeHasCode: false,
    excalHasCode: false,
    netRecoverableEth: 0.021,
  };

  it("dry-run never claims live broadcast", () => {
    const r = buildChronoloanMainnet(base);
    expect(r.liveBroadcast).toBe(false);
    expect(r.verdict).toBe("DRY_RUN");
    expect(r.honesty.doesNotMint137Eth).toBe(true);
    expect(r.txHashes).toHaveLength(0);
  });

  it("embeds autoscale plan in report", () => {
    const r = buildChronoloanMainnet(base);
    expect(r.autoscale.extractionPasses).toBeGreaterThan(0);
    expect(r.deployAll?.logScale).toBeDefined();
  });

  it("includes founder attestation in report", () => {
    const r = buildChronoloanMainnet(base);
    expect(r.founderAttestation?.founderEmail).toContain("@");
    expect(r.crossRefs.founderBootstrap).toBe("/treasure/founder-bootstrap.json");
  });
});
