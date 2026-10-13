/** Browser-safe metadata for the mine-and-collect report (no Node imports). */
export const MINE_COLLECT_REWARDS_PATH = "/treasure/mine-collect-rewards.json";

export const MINE_COLLECT_HONESTY =
  "Mine & Collect runs honest CPU hunts (Tetra-PoW EXCAL, STX-ORE ledger, cross-chain probes, BTC header hunt) then attempts real collection (vacuum, zkSync withdraw, SKYNT consolidate, testnet faucet probes). Rewards count as collected ONLY with verifiable tx hashes. 137 ETH is proof-ledger — not spendable without claimStarkProof. Browser MetaMask collection is documented for UI — vault keys required for CLI live sweeps.";

export type RewardVerdict =
  | "COLLECTED"
  | "MINED_LEDGER"
  | "NO_FIND"
  | "FAIL_CLOSED"
  | "PROBE_ONLY"
  | "SKIPPED";

export type NetworkRewardRow = {
  networkId: string;
  name: string;
  token: string;
  minedAmount: number;
  minedLabel: string;
  collectedAmount: number;
  collectedLabel: string;
  txHash: string | null;
  verdict: RewardVerdict;
  honesty: string;
};

export type CollectionRailResult = {
  rail: string;
  attempted: boolean;
  collectedEth: number;
  collectedSol: number;
  txHashes: string[];
  verdict: RewardVerdict;
  detail: string;
};

export type MineCollectReport = {
  kind: "mine-collect-rewards";
  version: "1.0.0";
  updatedAt: string;
  mode: "dry-run" | "live";
  verdict: "COLLECTED" | "MINED_ONLY" | "FAIL_CLOSED" | "NO_FIND";
  honestSummary: string;
  phases: {
    mining: { completed: boolean; networks: number; found: number };
    collection: { completed: boolean; railsAttempted: number; txCount: number };
  };
  networks: NetworkRewardRow[];
  collection: CollectionRailResult[];
  totals: {
    realEthCollected: number;
    realSolCollected: number;
    excalMined: number;
    stxOreMined: number;
    btcMined: number;
    txHashes: string[];
  };
  operator: {
    address: string | null;
    l1Eth: number;
    keySource: string | null;
    fundedForGas: boolean;
  };
  vault: {
    address: string;
    l1Eth: number;
    zkEth: number;
    canonicalBootyEth: number;
    spendableCanonical: false;
  };
  blockers: string[];
  metamaskUiNote: string;
  artifact: typeof MINE_COLLECT_REWARDS_PATH;
  honesty: {
    rewardOnlyWithTxProof: true;
    proofLedger137ExcludedFromCollected: true;
    note: typeof MINE_COLLECT_HONESTY;
  };
};

