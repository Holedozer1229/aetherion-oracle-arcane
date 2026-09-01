import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import {
  BRIDGE_DEPLOY_LS_KEY,
  buildDeployData,
  buildDeployedArtifact,
  defaultBridgeDeployArtifact,
  formatEth,
  MIN_DEPLOY_GAS_WEI,
  runBridgeDeployPreflight,
} from "./bridgeAutoDeploy";
import { ETHEREUM_MAINNET_CHAIN_ID } from "./bootyInject";

const STARK_FIXTURE = {
  stateSig: "0x3edc98233f564b97755d305eb899ae481908ed50dec43e71d5399988d5fc79e9",
  lock: {
    l2Dest: "0xc5a47c9adab637d1caa791cce193079d22c8cb20",
    amountWei: "137190325000000000000",
    commitment: "15be724ae4b2d79a879c2bfc9cf30c873ea9610e1d9b0afae769d84651463794",
  },
  vaa: { nonce: 1814332222 },
  starkProof: { traceRoot: "1078273c1d53844dbd884e219317da238da56586c40a55fd504d5b401778ffe4" },
};

describe("bridgeAutoDeploy", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url.includes("stark-bridge")) {
          return { ok: true, json: async () => STARK_FIXTURE } as Response;
        }
        if (url.includes("bytecode") || url.includes("SphinxBootyBridge")) {
          return { ok: true, text: async () => `0x${"60".repeat(200)}` } as Response;
        }
        return { ok: false } as Response;
      }),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });
  it("default artifact is fail-closed and honest about 137 ETH", () => {
    const artifact = defaultBridgeDeployArtifact();
    expect(artifact.kind).toBe("bridge-deploy");
    expect(artifact.status).toBe("NOT_DEPLOYED");
    expect(artifact.chainId).toBe(ETHEREUM_MAINNET_CHAIN_ID);
    expect(artifact.blockers.some((b) => /137 ETH|proof-ledger/i.test(b))).toBe(true);
    expect(artifact.zkClaim.submitDryRun).toBe("npm run zk:submit");
  });

  it("preflight fails closed without wallet or mainnet", async () => {
    const pre = await runBridgeDeployPreflight({
      signerAddress: null,
      balanceWei: 0n,
      chainId: 324,
    });
    expect(pre.ok).toBe(false);
    expect(pre.blockers.some((b) => /Connect/i.test(b))).toBe(true);
    expect(pre.blockers.some((b) => /chainId=1/i.test(b))).toBe(true);
  });

  it("preflight fails when unfunded even on mainnet", async () => {
    const pre = await runBridgeDeployPreflight({
      signerAddress: "0x5592CF5822Dea1c7AC79E17DDaBD67B2B095Db2A",
      balanceWei: 0n,
      chainId: 1,
    });
    expect(pre.ok).toBe(false);
    expect(pre.balanceOk).toBe(false);
    expect(pre.blockers.some((b) => /137 ETH proof-ledger/i.test(b))).toBe(true);
  });

  it("preflight passes structural checks with funded wallet on mainnet", async () => {
    const pre = await runBridgeDeployPreflight({
      signerAddress: "0x5592CF5822Dea1c7AC79E17DDaBD67B2B095Db2A",
      balanceWei: MIN_DEPLOY_GAS_WEI * 2n,
      chainId: 1,
      estimateGas: async () => 800_000n,
    });
    expect(pre.chainOk).toBe(true);
    expect(pre.bytecodePresent).toBe(true);
    expect(pre.deployDataPreview?.startsWith("0x")).toBe(true);
    expect(pre.ok).toBe(true);
  });

  it("encodes deploy data with constructor args", () => {
    const data = buildDeployData(
      `0x${"60".repeat(40)}`,
      `0x${"3e".repeat(32)}`,
    );
    expect(data.startsWith("0x")).toBe(true);
    expect(data.length).toBeGreaterThan(100);
  });

  it("buildDeployedArtifact marks DEPLOYED with zk claim refs", () => {
    const artifact = buildDeployedArtifact({
      deployer: "0xabc",
      bridgeAddress: "0xdef",
      deployTxHash: "0x123",
      stateSig: `0x${"aa".repeat(32)}`,
      vault: "0xc5a47c9adab637d1caa791cce193079d22c8cb20",
      bootyWei: "137190325000000000000",
      bytecodeHash: `0x${"bb".repeat(32)}`,
      preflight: {
        ok: true,
        chainId: 1,
        chainOk: true,
        signerAddress: "0xabc",
        balanceWei: MIN_DEPLOY_GAS_WEI,
        balanceEth: 0.01,
        balanceOk: true,
        bytecodePresent: true,
        bytecodeBytes: 3000,
        bytecodeHash: `0x${"bb".repeat(32)}`,
        estimatedGas: 800_000n,
        estimatedGasEth: 0.0008,
        gasOk: true,
        stateSig: `0x${"aa".repeat(32)}`,
        vault: "0xc5a47c9adab637d1caa791cce193079d22c8cb20",
        bootyWei: "137190325000000000000",
        deployDataPreview: "0x6080",
        blockers: [],
        warnings: [],
      },
    });
    expect(artifact.status).toBe("DEPLOYED");
    expect(artifact.bridgeAddress).toBe("0xdef");
    expect(artifact.zkClaim.note).toMatch(/msg.value MUST be 0/i);
  });

  it("formatEth renders wei as decimal", () => {
    expect(formatEth(1_500_000_000_000_000n)).toBe("0.001500");
  });

  it("uses stable localStorage key", () => {
    expect(BRIDGE_DEPLOY_LS_KEY).toBe("aetherion:sphinx-bridge-deploy");
  });
});
