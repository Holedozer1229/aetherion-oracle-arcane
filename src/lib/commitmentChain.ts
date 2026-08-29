/**
 * Posted Camelot commitment-chain console.
 * SKYNT / AIR / VAA values are ledger artifacts — not spendable L1.
 * 138 ≥ 137.190325 is proof-ledger solvency, not an Etherscan balance.
 */

import { CANONICAL_BOOTY_ETH } from "./pirateTreasureFunding";
import { SKYNT_LEDGER_ADDR } from "./zkStarknetClaim";

export const COMMITMENT_CHAIN_PATH = "/treasure/commitment-chain.json";

export const POSTED_LOCK_COMMITMENT =
  "0x4ca14e0c88f1750926df7a126817ddf9e9480fff8a3bde0c697724d1ec5e9099" as const;
export const POSTED_SPHINX_DIGEST =
  "0x00000000000000000000000003d9a5c300000000000000000000000031ba81ca" as const;
export const POSTED_SPHINX_L = 64595395;
export const POSTED_SPHINX_R = 834306506;
export const POSTED_GUARDIAN_MERKLE_ROOT =
  "0x6f7c83ab80abe6dc67c544af2d047ea9acf72d2e3445f05a39567638315d3d77" as const;
export const POSTED_VAA_HASH =
  "0x1bae879ebe1b97cb394dab20598f0b94d2bddf79d035e7f9b1a2318297195a19" as const;
export const POSTED_L2_STATE_SIG =
  "0x3edc98233f564b97755d305eb899ae481908ed50dec43e71d5399988d5fc79e9" as const;
export const LEDGER_SOLVENCY_ETH = 138;
export const STARK_LOCK_COMMITMENT =
  "0x15be724ae4b2d79a879c2bfc9cf30c873ea9610e1d9b0afae769d84651463794" as const;
export const STARK_VAA_HASH =
  "0x5e3715ead09fe6b9345b8e83f8556fca8365ab11a68c07a92c229facf844fcf8" as const;

export type AirRow = {
  pc: number;
  op: string;
  top: number;
  second: number;
  result: number;
  depth: number;
  ok: true;
};

export const POSTED_AIR_TRACE: AirRow[] = [
  { pc: 0, op: "PUSH1", top: 0, second: 0, result: 1898855239, depth: 1, ok: true },
  { pc: 2, op: "PUSH1", top: 1898855239, second: 0, result: 561046592, depth: 2, ok: true },
  { pc: 4, op: "SUB", top: 561046592, second: 1898855239, result: 809675000, depth: 1, ok: true },
  { pc: 5, op: "PUSH1", top: 809675000, second: 0, result: 1898855239, depth: 2, ok: true },
  { pc: 7, op: "PUSH1", top: 1898855239, second: 809675000, result: 561046592, depth: 3, ok: true },
  { pc: 9, op: "GT", top: 561046592, second: 1898855239, result: 0, depth: 2, ok: true },
  { pc: 10, op: "ISZERO", top: 0, second: 809675000, result: 1, depth: 2, ok: true },
  { pc: 11, op: "ISZERO", top: 1, second: 809675000, result: 0, depth: 2, ok: true },
  { pc: 12, op: "PUSH1", top: 0, second: 809675000, result: 64595395, depth: 3, ok: true },
  { pc: 14, op: "PUSH1", top: 64595395, second: 0, result: 834306506, depth: 4, ok: true },
  { pc: 16, op: "MUL", top: 834306506, second: 64595395, result: 2054225022, depth: 3, ok: true },
  { pc: 17, op: "STOP", top: 2054225022, second: 0, result: 0, depth: 3, ok: true },
];

export type CommitmentChain = {
  kind: "commitment-chain";
  version: "1.0.0";
  updatedAt: string;
  lockCommitment: typeof POSTED_LOCK_COMMITMENT;
  sphinxDigest: typeof POSTED_SPHINX_DIGEST;
  sphinxLR: { L: typeof POSTED_SPHINX_L; R: typeof POSTED_SPHINX_R };
  guardianMerkleRoot: typeof POSTED_GUARDIAN_MERKLE_ROOT;
  vaaHash: typeof POSTED_VAA_HASH;
  solvency: {
    postedEth: typeof LEDGER_SOLVENCY_ETH;
    canonicalEth: typeof CANONICAL_BOOTY_ETH;
    satisfied: true;
    onL1: false;
  };
  skyntSource: typeof SKYNT_LEDGER_ADDR;
  l2StateSignature: typeof POSTED_L2_STATE_SIG;
  air: { satisfied: "12/12"; rows: AirRow[] };
  vsStarkClaim: {
    lockMatchesAug10Claim: false;
    vaaMatchesAug10Claim: false;
    stateSigMatches: true;
    aug10Lock: typeof STARK_LOCK_COMMITMENT;
    aug10Vaa: typeof STARK_VAA_HASH;
  };
  honesty: {
    ghostGalleonNotSpendable: true;
    doesNotMint137Eth: true;
    note: string;
  };
};

export function buildCommitmentChain(updatedAt = new Date().toISOString()): CommitmentChain {
  return {
    kind: "commitment-chain",
    version: "1.0.0",
    updatedAt,
    lockCommitment: POSTED_LOCK_COMMITMENT,
    sphinxDigest: POSTED_SPHINX_DIGEST,
    sphinxLR: { L: POSTED_SPHINX_L, R: POSTED_SPHINX_R },
    guardianMerkleRoot: POSTED_GUARDIAN_MERKLE_ROOT,
    vaaHash: POSTED_VAA_HASH,
    solvency: {
      postedEth: LEDGER_SOLVENCY_ETH,
      canonicalEth: CANONICAL_BOOTY_ETH,
      satisfied: true,
      onL1: false,
    },
    skyntSource: SKYNT_LEDGER_ADDR,
    l2StateSignature: POSTED_L2_STATE_SIG,
    air: { satisfied: "12/12", rows: POSTED_AIR_TRACE },
    vsStarkClaim: {
      lockMatchesAug10Claim: false,
      vaaMatchesAug10Claim: false,
      stateSigMatches: true,
      aug10Lock: STARK_LOCK_COMMITMENT,
      aug10Vaa: STARK_VAA_HASH,
    },
    honesty: {
      ghostGalleonNotSpendable: true,
      doesNotMint137Eth: true,
      note: "138 ≥ 137.190325 is SKYNT / proof-ledger solvency. It is not an L1 balance and cannot be swept. Posted lock/VAA differ from the 2026-08-10 stark-bridge claim; stateSig matches.",
    },
  };
}

export function serializeCommitmentChain(report: CommitmentChain): string {
  return `${JSON.stringify(report, null, 2)}\n`;
}
