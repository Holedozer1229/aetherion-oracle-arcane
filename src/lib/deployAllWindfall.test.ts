import { describe, expect, it } from "vitest";
import { buildDeployAllWindfall, DEPLOY_GAS_UNITS, gasCostWei } from "./deployAllWindfall";
import { LAST_VACUUM_NET_WEI } from "./engineSelfFund";

describe("deployAllWindfall", () => {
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
    netRecoverableEth: 0.02099074,
  };

  it("fail-closes when operator unfunded", () => {
    const r = buildDeployAllWindfall(base);
    expect(r.verdict).toBe("DRY_RUN");
    expect(r.credentials.canBroadcastL1).toBe(false);
    expect(r.deploys.find((d) => d.id === "sphinx-bridge")?.status).toBe("blocked");
    expect(r.blockers.some((b) => /0 ETH/i.test(b))).toBe(true);
  });

  it("budget covers L1 deploys within ~$52 net", () => {
    const r = buildDeployAllWindfall(base);
    expect(r.budget.netRecoverableUsd).toBeGreaterThan(50);
    expect(r.budget.netRecoverableUsd).toBeLessThan(55);
    expect(r.budget.coversAllL1Deploys).toBe(true);
    expect(r.budget.coversSolanaDeploy).toBe(false);
  });

  it("marks solana deploy blocked", () => {
    const r = buildDeployAllWindfall(base);
    const sol = r.deploys.find((d) => d.id === "solana-fair-lattice");
    expect(sol?.status).toBe("blocked");
    expect(sol?.blockers[0]).toMatch(/SOL/);
  });

  it("allows deploy when operator funded", () => {
    const bridgeGas = gasCostWei(DEPLOY_GAS_UNITS.bridgeDeploy, base.l1WeiPerGas);
    const r = buildDeployAllWindfall({
      ...base,
      operatorL1Wei: bridgeGas + 1_000_000_000_000n,
    });
    expect(r.credentials.canBroadcastL1).toBe(true);
    expect(r.deploys.find((d) => d.id === "sphinx-bridge")?.status).toBe("pending");
  });

  it("never claims 137 ETH spendable", () => {
    const r = buildDeployAllWindfall(base);
    expect(r.honesty.doesNotMint137Eth).toBe(true);
    expect(r.honesty.proofLedgerExcludedEth).toBe(137.190325);
  });

  it("includes logScale multi-pass extraction plan", () => {
    const r = buildDeployAllWindfall(base);
    expect(r.logScale.version).toBe("1.0.0");
    expect(r.logScale.recoveryCurve.multiPassPlan.passes.length).toBeGreaterThan(0);
    expect(r.logScale.recoveryCurve.projectedTotalEth).toBeLessThan(0.1);
    expect(r.logScale.recoveryCurve.honesty.doesNotUnlock137Eth).toBe(true);
    expect(r.honestSummary).toMatch(/Log-scaled/i);
  });
});
