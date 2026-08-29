/**
 * Booty bridge — treasure proofs → vault claim → SOL deploy wallet.
 * FAIL-CLOSED: requires on-chain vault balance + TREASURE_BRIDGE_PRIVATE_KEY.
 */

import { TREASURE_VAULT, solBudgetFromEthBooty, CANONICAL_BOOTY_ETH } from "./pirateTreasureFunding";
import { ETHEREUM_RPC_DEFAULT, ZKSYNC_RPC_DEFAULT } from "./mainnetRpc";

export const BOOTY_VAULT = TREASURE_VAULT;
export const ZKSYNC_RPC = ZKSYNC_RPC_DEFAULT;
export const ETHEREUM_RPC = ETHEREUM_RPC_DEFAULT;
export const CLAIM_TX_PATH = "/treasure/claim_tx_eba9.json";

export type VaultBalances = {
  ethereumWei: bigint;
  zksyncWei: bigint;
  totalEth: number;
};

export type BootyBridgePlan = {
  vault: string;
  solanaRecipient: string;
  targetSol: number;
  canonicalEthBooty: number;
  vaultBalances: VaultBalances;
  claimReady: boolean;
  claimAmountEth: number;
  blockers: string[];
  steps: string[];
};

export type ClaimTxArtifact = {
  function: string;
  contract: string;
  to: string;
  amount_wei: string | number;
  amount_eth: number;
  calldata_hex: string;
  status: string;
};

export function weiToEth(wei: bigint): number {
  return Number(wei) / 1e18;
}

export function parseClaimTx(raw: ClaimTxArtifact): { to: `0x${string}`; data: `0x${string}`; value: bigint } {
  const value = BigInt(typeof raw.amount_wei === "string" ? raw.amount_wei : String(raw.amount_wei));
  return {
    to: raw.to as `0x${string}`,
    data: raw.calldata_hex as `0x${string}`,
    value,
  };
}

export function buildBootyBridgePlan(
  vaultBalances: VaultBalances,
  solanaRecipient: string,
  claim?: ClaimTxArtifact | null,
): BootyBridgePlan {
  const blockers: string[] = [];
  const steps: string[] = [
    "Verify treasure proofs in public/treasure/booty-manifest.json",
    "Broadcast SphinxWormholeBridge submitVAA (micro-claim) from vault EOA",
    "Swap bridged ETH → SOL (Jupiter / Wormhole / manual CEX)",
    `Send SOL to deploy wallet ${solanaRecipient}`,
    "npm run booty:mainnet",
  ];

  const claimReady = claim?.status === "SIGNED_READY_TO_BROADCAST";
  const claimAmountEth = claim?.amount_eth ?? 0;

  if (vaultBalances.totalEth < claimAmountEth) {
    blockers.push(
      `Vault holds ~${vaultBalances.totalEth.toFixed(4)} ETH on-chain; proofs reference ${CANONICAL_BOOTY_ETH} ETH (intent geometry only until L1 deposit).`,
    );
  }
  if (!claimReady) {
    blockers.push("Micro-claim artifact not in SIGNED_READY_TO_BROADCAST state.");
  }
  if (!solanaRecipient) {
    blockers.push("Solana deploy wallet address required.");
  }

  return {
    vault: BOOTY_VAULT,
    solanaRecipient,
    targetSol: solBudgetFromEthBooty(),
    canonicalEthBooty: CANONICAL_BOOTY_ETH,
    vaultBalances,
    claimReady,
    claimAmountEth,
    blockers,
    steps,
  };
}
