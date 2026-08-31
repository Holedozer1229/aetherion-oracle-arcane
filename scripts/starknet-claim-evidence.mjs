#!/usr/bin/env node
/**
 * Canonical StarkNet claim evidence — binds PoS, SKYNT, spendability, claimStarkProof.
 * Dry-run by default. Never fabricates successful claims.
 *
 * Live probe: STARKNET_CLAIM_EVIDENCE_LIVE=1 (RPC + optional simulation).
 *
 *   npm run starknet:claim-evidence
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { execSync } from "node:child_process";
import { createPublicClient, http, formatEther } from "viem";
import { mainnet } from "viem/chains";
import {
  buildStarknetClaimEvidence,
  starknetClaimEvidenceTraceLines,
} from "../src/lib/qai/starknetClaimEvidence.ts";
import { buildSpendabilityPlaybook } from "../src/lib/qai/spendabilityPlaybook.ts";
import { buildPosEvidence } from "../src/lib/qai/posEvidence.ts";
import { EXCAL_CREATE2_PREDICTED } from "../src/lib/eip7949Excal.ts";
import { TREASURE_VAULT } from "../src/lib/pirateTreasureFunding.ts";
import { SKYNT_SOURCE_WALLET } from "../src/lib/zkStarknetClaim.ts";
import { SOLANA_DERIVED_EVM } from "../src/lib/liveMainnetLedger.ts";
import { LAST_VACUUM_NET_WEI } from "../src/lib/engineSelfFund.ts";
import { resolveBridgeKey } from "./lib/resolve-bridge-key.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public/treasure/starknet-claim-evidence.json");
const POS = join(ROOT, "public/treasure/pos-evidence.json");
const SPEND = join(ROOT, "public/treasure/spendability-playbook.json");
const SKYNT = join(ROOT, "public/treasure/skynt-provenance-chain.json");
const TETRA = join(ROOT, "public/treasure/tetra-pow.json");
const STARK = join(ROOT, "public/treasure/stark-bridge-claim-1814332222_88b0.json");
const ZK = join(ROOT, "public/treasure/zkstarknet-mainnet-claim.json");
const RPC = process.env.ETHEREUM_RPC ?? "https://ethereum.publicnode.com";
const ZKSYNC_RPC = process.env.ZKSYNC_RPC ?? "https://mainnet.era.zksync.io";
const LIVE =
  process.env.STARKNET_CLAIM_EVIDENCE_LIVE === "1" ||
  process.env.STARKNET_CLAIM_EVIDENCE_LIVE === "true";

const zksync = {
  ...mainnet,
  id: 324,
  name: "zkSync Era",
  rpcUrls: { default: { http: [ZKSYNC_RPC] } },
};

function loadJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

function ensureArtifact(path, cmd, label) {
  if (existsSync(path)) return;
  console.log(`==> ${label} missing — running ${cmd}…`);
  execSync(cmd, { cwd: ROOT, stdio: "inherit" });
}

async function simulateClaim(zkClient, claim, from) {
  if (!claim?.mainnetClaim?.calldata) return undefined;
  try {
    await zkClient.call({
      account: from,
      to: claim.mainnetClaim.contract,
      data: claim.mainnetClaim.calldata,
      value: 0n,
    });
    return true;
  } catch {
    return false;
  }
}

async function main() {
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  STARKNET CLAIM EVIDENCE — canonical PoS + SKYNT + claim bundle  ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log("");
  console.log(`Mode: ${LIVE ? "live RPC probe" : "dry-run (RPC balance checks)"}`);
  console.log("");

  ensureArtifact(SPEND, "npx --yes tsx ./scripts/spendability-audit.mjs", "spendability-playbook.json");
  ensureArtifact(POS, "npx --yes tsx ./scripts/pos-evidence.mjs", "pos-evidence.json");

  const provenance = existsSync(SKYNT)
    ? loadJson(SKYNT)
    : { stateSig: "0x0", verdict: "MISSING", onChainL1TxFound: 0, links: [] };
  const starkBridge = existsSync(STARK) ? loadJson(STARK) : null;
  const zkClaim = existsSync(ZK) ? loadJson(ZK) : null;
  const spendability = existsSync(SPEND) ? loadJson(SPEND) : null;
  let posEvidence = existsSync(POS) ? loadJson(POS) : null;

  let tetra = null;
  if (existsSync(TETRA)) {
    const t = loadJson(TETRA);
    tetra = {
      tipHash: t.tip?.hash ?? "",
      predictedL1: t.predictedL1 ?? EXCAL_CREATE2_PREDICTED,
    };
  }

  const ethClient = createPublicClient({
    chain: mainnet,
    transport: http(RPC, { fetchOptions: { headers: { "user-agent": "aetherion-starknet-evidence/1" } } }),
  });
  const zkClient = createPublicClient({
    chain: zksync,
    transport: http(ZKSYNC_RPC),
  });

  let operatorAddress = SOLANA_DERIVED_EVM;
  try {
    const key = resolveBridgeKey();
    if (key?.address) operatorAddress = key.address;
  } catch {
    /* default */
  }

  const [vaultL1, vaultZk, operatorL1, vaultCode, create2Code, create2Wei, block] = await Promise.all([
    ethClient.getBalance({ address: TREASURE_VAULT }),
    zkClient.getBalance({ address: TREASURE_VAULT }),
    ethClient.getBalance({ address: operatorAddress }),
    ethClient.getCode({ address: TREASURE_VAULT }),
    ethClient.getCode({ address: EXCAL_CREATE2_PREDICTED }),
    ethClient.getBalance({ address: EXCAL_CREATE2_PREDICTED }),
    ethClient.getBlock({ blockTag: "latest" }),
  ]);

  const vaultHasCode = !!vaultCode && vaultCode !== "0x";
  const vaultIsEoa = !vaultHasCode;
  const create2HasCode = !!create2Code && create2Code !== "0x";
  const operatorFunded = operatorL1 > 0n;

  let simulationPassed;
  if (LIVE && zkClaim) {
    simulationPassed = await simulateClaim(zkClient, zkClaim, operatorAddress);
  }

  if (!posEvidence && existsSync(TETRA)) {
    const tetraFull = loadJson(TETRA);
    posEvidence = buildPosEvidence({
      tetra: tetraFull,
      provenance: {
        stateSig: provenance.stateSig,
        verdict: provenance.verdict ?? "unknown",
        create2Salt: provenance.create2Salt,
      },
      probe: {
        liveExecutionBlock: Number(block.number),
        predictedHasCode: create2HasCode,
        predictedWei: create2Wei,
        operatorWei: operatorL1,
        operatorAddress,
        live: LIVE,
      },
    });
  }

  const spendabilityBuilt =
    spendability ??
    buildSpendabilityPlaybook({
      vaultL1Wei: vaultL1,
      vaultZkWei: vaultZk,
      operatorL1Wei: operatorL1,
      skyntPortfolioL1Wei: 0n,
      vacuumStockWei: LAST_VACUUM_NET_WEI,
      create2HasCode,
      create2Wei,
      operatorAddress,
      provenance: {
        stateSig: provenance.stateSig,
        verdict: provenance.verdict,
        onChainL1TxFound: provenance.onChainL1TxFound,
      },
      tetra,
      live: LIVE,
    });

  const evidence = buildStarknetClaimEvidence({
    posEvidence,
    spendability: spendabilityBuilt,
    provenance: {
      stateSig: provenance.stateSig,
      verdict: provenance.verdict ?? "unknown",
      onChainL1TxFound: provenance.onChainL1TxFound,
      links: provenance.links,
    },
    starkBridge,
    zkClaim,
    probe: {
      vaultHasCode,
      vaultIsEoa,
      vaultBalanceEth: Number(formatEther(vaultL1)),
      vaultZkBalanceEth: Number(formatEther(vaultZk)),
      operatorFunded,
      create2HasCode,
      create2Wei,
      simulationPassed,
      live: LIVE,
    },
    tetra,
  });

  writeFileSync(OUT, `${JSON.stringify(evidence, null, 2)}\n`);

  console.log(`Verdict:     ${evidence.verdict}`);
  console.log(`137 ETH:     ${evidence.starkClaim.amountEth} — proof-ledger`);
  console.log(`Vault:       ${TREASURE_VAULT}  EOA=${evidence.starkClaim.vaultIsEoa}`);
  console.log(`Vault bal:   L1 ${formatEther(vaultL1)} ETH  zk ${formatEther(vaultZk)} ETH`);
  console.log(`PoS:         ${evidence.posEvidence.verdict}`);
  console.log(`Spend:       ${evidence.spendabilityCrossRef.playbookVerdict} (${evidence.spendabilityCrossRef.pathSummary.total} paths)`);
  console.log(`Preconds:    ${evidence.preconditionsMet}/${evidence.preconditions.length}`);
  console.log("");
  console.log(evidence.honestSummary);
  console.log("");
  console.log("Required preconditions:");
  for (const p of evidence.preconditions.filter((x) => x.required)) {
    console.log(`  ${p.met ? "✓" : "⊘"} ${p.label}`);
  }
  console.log("");
  console.log(`Wrote ${OUT}`);
  console.log("");
  for (const line of starknetClaimEvidenceTraceLines(evidence)) {
    console.log(line);
  }
}

main().catch((err) => {
  console.error("starknet-claim-evidence crashed:", err?.message ?? err);
  process.exit(1);
});
