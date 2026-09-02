import { describe, expect, it } from "vitest";
import { generatePrivateKey, signMessage } from "viem/accounts";
import { privateKeyToAccount } from "viem/accounts";
import { broadcastPhysicsClaimMainnet, evaluatePhysicsClaimBroadcast } from "./mainnetPhysicsClaim";
import { buildPhysicsClaimAttestation } from "./mainnetPhysicsClaim";
import { runDustExperimentChecklist, scanDustBalances } from "./dustExperiment";
import { SOLANA_DERIVED_EVM } from "../liveMainnetLedger";

describe("dustExperiment", () => {
  const seed = "vitest-dust-experiment";

  it("scanDustBalances returns wei strings for known wallets", async () => {
    const { balances, minGas } = await scanDustBalances({
      ethRpc: "https://ethereum.publicnode.com",
      zkRpc: "https://mainnet.era.zksync.io",
    });
    expect(balances.length).toBeGreaterThanOrEqual(4);
    expect(balances.find((b) => b.id === "operator")?.address.toLowerCase()).toBe(
      SOLANA_DERIVED_EVM.toLowerCase(),
    );
    expect(minGas.l1MinSelfTxWei).toMatch(/^\d+$/);
    expect(minGas.zkMinSelfTxWei).toMatch(/^\d+$/);
  });

  it("dry-run checklist produces report without broadcast", async () => {
    const { report } = await runDustExperimentChecklist({
      seed,
      live: false,
      ethRpc: "https://ethereum.publicnode.com",
      zkRpc: "https://mainnet.era.zksync.io",
    });
    expect(report.kind).toBe("dust-experiment-report");
    expect(report.localExperiment.solved).toBe(true);
    expect(report.verdict).toBe("DRY_RUN");
    expect(report.broadcast.chosenNetwork).toBeNull();
    expect(report.honestSummary).toMatch(/Dry-run/i);
  });

  it("fail-closes live when keyed wallet unfunded on L1 and zkSync", async () => {
    const pk = generatePrivateKey();
    const account = privateKeyToAccount(pk);
    const { report } = await runDustExperimentChecklist({
      seed,
      live: true,
      privateKey: pk,
      operatorAddress: account.address,
      ethRpc: "https://ethereum.publicnode.com",
      zkRpc: "https://mainnet.era.zksync.io",
    });
    expect(report.verdict).toBe("FAIL_CLOSED");
    expect(report.broadcast.txHash).toBeNull();
  });

  it("evaluatePhysicsClaimBroadcast supports zkSync network", () => {
    const att = buildPhysicsClaimAttestation({ seed });
    const eval_ = evaluatePhysicsClaimBroadcast({
      attestation: att,
      live: true,
      operatorAddress: SOLANA_DERIVED_EVM as `0x${string}`,
      operatorWei: 10n ** 15n,
      minGasWei: 10n ** 12n,
      signerPresent: true,
      network: "zksync-era",
    });
    expect(eval_.network).toBe("zksync-era");
    expect(eval_.chainId).toBe(324);
    expect(eval_.status).toBe("READY_TO_BROADCAST");
  });

  it("mocked zkSync broadcast when funded", async () => {
    const pk = generatePrivateKey();
    const account = privateKeyToAccount(pk);
    const att = buildPhysicsClaimAttestation({ seed, operatorAddress: account.address });
    let sent = false;

    const artifact = await broadcastPhysicsClaimMainnet(att, {
      live: true,
      network: "zksync-era",
      operatorAddress: account.address,
      privateKey: pk,
      getZkBalance: async () => 10n ** 17n,
      getZkGasPrice: async () => 45_250_000n,
      getZkTransactionCount: async () => 0,
      signMessage: async ({ privateKey, message }) => signMessage({ privateKey, message }),
      signTransaction: async () => "0xsigned" as `0x${string}`,
      sendRawTransaction: async () => {
        sent = true;
        return "0xabc123def4567890123456789012345678901234567890123456789012345678" as `0x${string}`;
      },
    });

    expect(sent).toBe(true);
    expect(artifact.broadcast.network).toBe("zksync-era");
    expect(artifact.broadcast.status).toBe("BROADCAST");
  });
});
