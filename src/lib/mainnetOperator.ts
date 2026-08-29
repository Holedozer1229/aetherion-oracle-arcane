/**
 * Single mainnet operator status — fail-closed, never invents 137 ETH on L1.
 */

import { CANONICAL_BOOTY_ETH, TREASURE_VAULT } from "./pirateTreasureFunding";
import { CLAIM_TX_VALUE_WEI } from "./zkStarknetClaim";

export const MAINNET_STATUS_PATH = "/treasure/mainnet-operator-status.json";

export type OperatorStageId =
  | "provenance"
  | "vault_audit"
  | "l2_withdraw"
  | "l1_claim_withdrawal"
  | "claim_stark"
  | "inject_bridge"
  | "wormhole_swap"
  | "solana_deploy";

export type OperatorStage = {
  id: OperatorStageId;
  label: string;
  status: "ok" | "blocked" | "ready" | "skipped";
  detail: string;
};

export type MainnetOperatorInput = {
  vaultL1Wei: bigint;
  vaultZkWei: bigint;
  signerPresent: boolean;
  signerAddress?: string;
  signerL1Wei?: bigint;
  signerZkWei?: bigint;
  claimValueWei: string;
  claimContractIsContract: boolean;
  provenanceVerdict?: string;
  provenanceOnChainL1TxFound?: number;
  injectBytecodePresent: boolean;
  injectBridgeAddress?: string | null;
  solanaRecipient?: string;
  ethrexProofPresent?: boolean;
  zksyncFinalizeProofPresent?: boolean;
};

export type MainnetOperatorStatus = {
  kind: "mainnet-operator-status";
  version: "1.0.0";
  updatedAt: string;
  vault: string;
  canonicalEthBooty: number;
  onChain: {
    l1Wei: string;
    zkSyncWei: string;
    l1Eth: number;
    zkSyncEth: number;
    spendableCanonical: boolean;
  };
  claimTxValueWei: string;
  softwareReady: boolean;
  readyToBroadcast: boolean;
  verdict: "READY_TO_BROADCAST" | "FAIL_CLOSED";
  stages: OperatorStage[];
  blockers: string[];
  next: string[];
};

export function buildMainnetOperatorStatus(input: MainnetOperatorInput): MainnetOperatorStatus {
  const l1Eth = Number(input.vaultL1Wei) / 1e18;
  const zkEth = Number(input.vaultZkWei) / 1e18;
  const spendableCanonical = l1Eth >= CANONICAL_BOOTY_ETH * 0.99;
  const blockers: string[] = [];
  const stages: OperatorStage[] = [];

  const provenanceOk =
    !input.provenanceVerdict ||
    /PROOF.LOCKED|CONSISTENT|VERIFIED/i.test(input.provenanceVerdict);
  stages.push({
    id: "provenance",
    label: "SKYNT provenance trace",
    status: provenanceOk ? "ok" : "blocked",
    detail: input.provenanceVerdict ?? "not run",
  });
  if ((input.provenanceOnChainL1TxFound ?? 0) === 0 && input.provenanceVerdict) {
    blockers.push(
      "SKYNT wallet txs are not on public Ethereum L1 — 137 ETH remains proof-ledger only.",
    );
  }

  stages.push({
    id: "vault_audit",
    label: "Vault on-chain audit",
    status: spendableCanonical ? "ok" : "blocked",
    detail: `L1 ${l1Eth.toFixed(6)} ETH + zkSync ${zkEth.toFixed(6)} ETH (canonical ${CANONICAL_BOOTY_ETH} ETH not on L1)`,
  });
  if (!spendableCanonical) {
    blockers.push(
      `137 ETH is not spendable on L1 (vault L1 ${l1Eth.toFixed(6)} ETH, zkSync ${zkEth.toFixed(6)} ETH).`,
    );
  }

  const signerIsVault =
    Boolean(input.signerAddress) &&
    input.signerAddress.toLowerCase() === TREASURE_VAULT.toLowerCase();
  const canWithdrawL2 = input.vaultZkWei > 200_000_000_000_000n && signerIsVault;
  stages.push({
    id: "l2_withdraw",
    label: "zkSync L2 withdraw",
    status: canWithdrawL2 ? "ready" : input.vaultZkWei === 0n ? "skipped" : "blocked",
    detail: canWithdrawL2
      ? `Ready to withdraw ~${zkEth.toFixed(6)} ETH dust to L1 vault`
      : input.signerPresent
        ? `Signer ${input.signerAddress ?? "?"} is not vault ${TREASURE_VAULT} — cannot withdraw vault L2 ETH`
        : "Needs vault EOA key to sign L2 withdraw",
  });
  if (input.vaultZkWei > 0n && !signerIsVault) {
    blockers.push(
      "Set TREASURE_BRIDGE_PRIVATE_KEY for vault EOA 0xc5a47…cb20 to withdraw zkSync dust to L1.",
    );
  }

  const l1ClaimReady = Boolean(input.ethrexProofPresent || input.zksyncFinalizeProofPresent);
  stages.push({
    id: "l1_claim_withdrawal",
    label: "L1 claimWithdrawal (ethrex / zkSync finalize)",
    status: l1ClaimReady ? "ready" : "blocked",
    detail: l1ClaimReady
      ? "Merkle proof present — claim with value 0"
      : "Awaiting L2 withdraw inclusion + merkle proof",
  });
  if (!l1ClaimReady) {
    blockers.push(
      "No ethrex/zkSync merkle proof — run L2 withdraw, wait for batch verify, then npm run claim:withdrawal.",
    );
  }

  const claimValueOk = input.claimValueWei === CLAIM_TX_VALUE_WEI || input.claimValueWei === "0";
  stages.push({
    id: "claim_stark",
    label: "claimStarkProof (value 0)",
    status: claimValueOk && input.claimContractIsContract ? "ready" : "blocked",
    detail: input.claimContractIsContract
      ? `valueWei=${input.claimValueWei} — release from contract`
      : "Vault is EOA — claimStarkProof to vault address reverts. Deploy SphinxBootyBridge (npm run inject:booty).",
  });
  if (!input.claimContractIsContract) {
    blockers.push("Vault is an EOA — deploy SphinxBootyBridge before claimStarkProof.");
  }
  if (!claimValueOk) {
    blockers.push(`claim artifact valueWei must be 0 (got ${input.claimValueWei}) — do not attach 137 ETH.`);
  }

  stages.push({
    id: "inject_bridge",
    label: "SphinxBootyBridge inject",
    status: input.injectBridgeAddress
      ? "ok"
      : input.injectBytecodePresent
        ? "ready"
        : "blocked",
    detail: input.injectBridgeAddress
      ? `Bridge ${input.injectBridgeAddress}`
      : input.injectBytecodePresent
        ? "Bytecode compiled — deploy needs L1 gas + key"
        : "Compile + deploy: npm run inject:booty",
  });
  if (!input.injectBytecodePresent && !input.injectBridgeAddress) {
    blockers.push("SphinxBootyBridge bytecode missing — npm run inject:booty compiles it.");
  }
  if (!input.signerPresent) {
    blockers.push("No signing key — TREASURE_BRIDGE_PRIVATE_KEY or ~/.config/solana/id.json.");
  } else if ((input.signerL1Wei ?? 0n) === 0n) {
    blockers.push("Signer has 0 ETH on L1 — fund for gas (do not invent 137 ETH).");
  }

  stages.push({
    id: "wormhole_swap",
    label: "Wormhole ETH → SOL",
    status: spendableCanonical && input.signerPresent ? "ready" : "blocked",
    detail: spendableCanonical
      ? "L1 booty present — wrapAndTransferETH"
      : "Blocked until spendable L1 ETH exists",
  });

  stages.push({
    id: "solana_deploy",
    label: "Solana mainnet deploy",
    status: input.solanaRecipient ? "blocked" : "blocked",
    detail: input.solanaRecipient
      ? `Wallet ${input.solanaRecipient} — needs mainnet SOL (deploy wallet currently unfunded)`
      : "SOLANA_DEPLOY_WALLET unset",
  });
  if (!input.solanaRecipient) {
    blockers.push("Solana deploy wallet unset.");
  } else {
    blockers.push(
      `Solana deploy wallet ${input.solanaRecipient} needs mainnet SOL — do not invent funded balances.`,
    );
  }

  const softwareReady = claimValueOk;
  const readyToBroadcast = softwareReady && spendableCanonical && input.signerPresent && input.claimContractIsContract;

  return {
    kind: "mainnet-operator-status",
    version: "1.0.0",
    updatedAt: new Date().toISOString(),
    vault: TREASURE_VAULT,
    canonicalEthBooty: CANONICAL_BOOTY_ETH,
    onChain: {
      l1Wei: input.vaultL1Wei.toString(),
      zkSyncWei: input.vaultZkWei.toString(),
      l1Eth,
      zkSyncEth: zkEth,
      spendableCanonical,
    },
    claimTxValueWei: CLAIM_TX_VALUE_WEI,
    softwareReady,
    readyToBroadcast,
    verdict: readyToBroadcast ? "READY_TO_BROADCAST" : "FAIL_CLOSED",
    stages,
    blockers: [...new Set(blockers)],
    next: [
      "npm run trace:skynt",
      "npm run inject:booty  (deploy SphinxBootyBridge, claim value 0)",
      "npm run claim:withdrawal  (L2 withdraw + L1 merkle claim)",
      "npm run swap:booty  (Wormhole ETH → SOL)",
      "npm run booty:mainnet",
    ],
  };
}
