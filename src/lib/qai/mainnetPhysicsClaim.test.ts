import { describe, expect, it } from "vitest";
import { privateKeyToAccount } from "viem/accounts";
import { generatePrivateKey, signMessage } from "viem/accounts";
import {
  buildExperimentEvidenceHash,
  buildPhysicsClaimAttestation,
  buildPhysicsClaimAttestationRoot,
  broadcastPhysicsClaimMainnet,
  encodePhysicsClaimCalldata,
  evaluatePhysicsClaimBroadcast,
  physicsClaimSignMessage,
  signPhysicsClaim,
  type PhysicsClaimAttestation,
} from "./mainnetPhysicsClaim";
import { runErEprP2pExperiment } from "./erEprP2pExperiment";
import { SOLANA_DERIVED_EVM } from "../liveMainnetLedger";

describe("mainnetPhysicsClaim", () => {
  const seed = "vitest-physics-claim";
  const evidence = runErEprP2pExperiment({ seed });

  it("builds attestation with ER_EPR_WORMHOLE_EXPERIMENT claim type", () => {
    const att = buildPhysicsClaimAttestation({ seed, timestamp: "2026-01-01T00:00:00.000Z" });
    expect(att.claimType).toBe("ER_EPR_WORMHOLE_EXPERIMENT");
    expect(att.disclaimer).toMatch(/not peer-reviewed physics proof/i);
    expect(att.wormholeLedgerRoot).toBe(evidence.sharedLedgerRoot);
    expect(att.unityAnchor.unityHolds).toBe(true);
    expect(att.honesty.isAttestationNotPhysicsProof).toBe(true);
    expect(att.founderAttestation.operatorAddress).toBe(SOLANA_DERIVED_EVM.toLowerCase());
  });

  it("experimentEvidenceHash is deterministic for fixed evidence", () => {
    const h1 = buildExperimentEvidenceHash(evidence);
    const h2 = buildExperimentEvidenceHash(evidence);
    expect(h1).toBe(h2);
    expect(h1).toMatch(/^0x[a-f0-9]{64}$/);
  });

  it("attestationRoot binds claim fields deterministically", () => {
    const att = buildPhysicsClaimAttestation({ seed, timestamp: "2026-01-01T00:00:00.000Z" });
    const root = buildPhysicsClaimAttestationRoot({
      claimType: "ER_EPR_WORMHOLE_EXPERIMENT",
      experimentEvidenceHash: att.experimentEvidenceHash,
      wormholeLedgerRoot: att.wormholeLedgerRoot,
      unityAnchor: att.unityAnchor,
      timestamp: att.timestamp,
      founderAddress: att.founderAttestation.operatorAddress,
    });
    expect(root).toBe(att.attestationRoot);
  });

  it("encodePhysicsClaimCalldata prefixes attestation root", () => {
    const att = buildPhysicsClaimAttestation({ seed });
    const data = encodePhysicsClaimCalldata(att.attestationRoot);
    expect(data.startsWith("0x")).toBe(true);
    expect(data.length).toBe(2 + 64 + 64);
    expect(data.toLowerCase()).toContain(att.attestationRoot.slice(2).toLowerCase());
  });

  it("signPhysicsClaim produces EIP-191 signature", async () => {
    const pk = generatePrivateKey();
    const att = buildPhysicsClaimAttestation({ seed, operatorAddress: privateKeyToAccount(pk).address });
    const sig = await signPhysicsClaim(att, pk, async ({ message, privateKey }) =>
      signMessage({ privateKey, message }),
    );
    expect(sig.message).toContain("Aetherion Physics Claim Attestation");
    expect(sig.message).toContain(att.attestationRoot);
    expect(sig.signature).toMatch(/^0x[a-f0-9]+$/);
    expect(sig.signer.toLowerCase()).toBe(privateKeyToAccount(pk).address.toLowerCase());
  });

  it("physicsClaimSignMessage includes disclaimer", () => {
    const att = buildPhysicsClaimAttestation({ seed });
    const msg = physicsClaimSignMessage(att.attestationRoot);
    expect(msg).toMatch(/does NOT prove ER=EPR/i);
    expect(msg).toMatch(/not peer-reviewed physics proof/i);
  });

  it("fail-closes broadcast without operator gas", async () => {
    const att = buildPhysicsClaimAttestation({ seed });
    const artifact = await broadcastPhysicsClaimMainnet(att, {
      live: true,
      operatorAddress: SOLANA_DERIVED_EVM as `0x${string}`,
      privateKey: generatePrivateKey(),
      getBalance: async () => 0n,
      getTransactionCount: async () => 0,
      getGasPrice: async () => 1_000_000_000n,
      signMessage: async ({ privateKey, message }) => signMessage({ privateKey, message }),
      signTransaction: async () => "0xdead" as `0x${string}`,
      sendRawTransaction: async () => {
        throw new Error("should not broadcast");
      },
    });

    expect(artifact.broadcast.status).toBe("FAIL_CLOSED");
    expect(artifact.broadcast.blockers.some((b) => /insufficient.*L1/i.test(b))).toBe(true);
    expect(artifact.broadcast.txHash).toBeUndefined();
    expect(artifact.honestSummary).toMatch(/FAIL_CLOSED/i);
  });

  it("dry-run does not attempt broadcast", () => {
    const att = buildPhysicsClaimAttestation({ seed }) as PhysicsClaimAttestation;
    const eval_ = evaluatePhysicsClaimBroadcast({
      attestation: att,
      live: false,
      operatorAddress: SOLANA_DERIVED_EVM as `0x${string}`,
      operatorWei: 0n,
      signerPresent: false,
    });
    expect(eval_.status).toBe("DRY_RUN");
    expect(eval_.mode).toBe("dry-run");
  });

  it("ready when live + funded + key + solved evidence", () => {
    const att = buildPhysicsClaimAttestation({ seed });
    const eval_ = evaluatePhysicsClaimBroadcast({
      attestation: att,
      live: true,
      operatorAddress: SOLANA_DERIVED_EVM as `0x${string}`,
      operatorWei: 10n ** 16n,
      signerPresent: true,
      signature: "0xabc" as `0x${string}`,
    });
    expect(eval_.status).toBe("READY_TO_BROADCAST");
    expect(eval_.blockers).toHaveLength(0);
  });

  it("mocked provider broadcasts when funded", async () => {
    const pk = generatePrivateKey();
    const account = privateKeyToAccount(pk);
    const att = buildPhysicsClaimAttestation({ seed, operatorAddress: account.address });
    let sent = false;

    const artifact = await broadcastPhysicsClaimMainnet(att, {
      live: true,
      operatorAddress: account.address,
      privateKey: pk,
      getBalance: async () => 10n ** 17n,
      getTransactionCount: async () => 0,
      getGasPrice: async () => 1_000_000_000n,
      signMessage: async ({ privateKey, message }) => signMessage({ privateKey, message }),
      signTransaction: async () => "0xsigned" as `0x${string}`,
      sendRawTransaction: async (raw) => {
        sent = true;
        expect(raw).toBe("0xsigned");
        return "0xabc123def4567890123456789012345678901234567890123456789012345678" as `0x${string}`;
      },
    });

    expect(sent).toBe(true);
    expect(artifact.broadcast.status).toBe("BROADCAST");
    expect(artifact.broadcast.txHash).toMatch(/^0x/);
    expect(artifact.signature).not.toBeNull();
  });
});
