/**
 * Wormhole block hash — live mainnet block header through wormhole pipeline.
 *
 * Fetches latest ETH and/or BTC block headers via public RPC, routes through
 * engineerWormhole → Merkaba bitcoin-isomorph → unity anchor C=1=x, compares
 * wormhole-derived hash vs actual block hash, and honestly reports why block
 * reward submission cannot succeed without real PoW/PoS participation.
 *
 * FAIL_CLOSED / dry-run by default. Live submit gated — will fail unless
 * miraculously valid (expected: never on mainnet CPU).
 */

import { createPublicClient, http } from "viem";
import { mainnet } from "viem/chains";
import { sha256 } from "@noble/hashes/sha2.js";
import { engineerWormhole, type WormholeEngineeringResult } from "./wormholeEngineering";
import { toHex } from "../sacredGeometry/hexagramSequenceHash";
import { bitsToTarget, hashMeetsTarget } from "../bitcoinBlockMine";
import { fetchLiveBitcoinTip, genesisTip, type BlockTip } from "../retrocausalBlockFire";
import { ethereumRpc } from "../mainnetRpc";
import { CANONICAL_BOOTY_ETH } from "../pirateTreasureFunding";

export const WORMHOLE_BLOCK_HASH_KIND = "wormhole-block-hash";
export const WORMHOLE_BLOCK_HASH_VERSION = "1.0.0";
export const WORMHOLE_BLOCK_HASH_PATH = "/treasure/wormhole-block-hash.json";

export const WORMHOLE_BLOCK_HONESTY =
  "Wormhole block hash lab — routes live mainnet headers through formal geometric pipeline. ETH is PoS since Merge (no PoW block reward via hashing). BTC requires hash below network target (~10²⁰+ H/s). Merkaba/wormhole lab is NOT mining infrastructure. No fake tx submissions. 137 ETH = proof ledger only.";

export type ChainKind = "eth" | "btc";

export type FetchedBlockHeader = {
  chain: ChainKind;
  height: number;
  blockHash: string;
  headerBytes: Uint8Array;
  headerHex: string;
  bits?: number;
  targetHex?: string;
  source: "live" | "mock" | "genesis";
  fetchedAt: string;
};

export type WormholeHashComparison = {
  actualBlockHash: string;
  merkabaDigestHex: string;
  wormholeAttestationRoot: string;
  hashesMatch: boolean;
  matchNote: string;
  engineering: WormholeEngineeringResult;
};

export type BlockRewardSubmitResult = {
  chain: ChainKind;
  mode: "dry-run" | "live";
  attempted: boolean;
  submitted: false;
  rewardClaimed: false;
  meetsDifficulty: boolean;
  /** True when header is from an already-mined block (reward claimed by original miner). */
  alreadyMined: boolean;
  verdict:
    | "FAIL_CLOSED"
    | "NO_REWARD_PATH"
    | "ALREADY_MINED"
    | "HASH_BELOW_TARGET_DRY_RUN"
    | "WOULD_SUBMIT_LIVE";
  blockers: string[];
  detail: string;
  /** Estimated hashes/sec needed for BTC (order of magnitude). */
  networkHashRateNote?: string;
};

export type WormholeBlockHashReport = {
  kind: typeof WORMHOLE_BLOCK_HASH_KIND;
  version: typeof WORMHOLE_BLOCK_HASH_VERSION;
  updatedAt: string;
  mode: "dry-run" | "live";
  honesty: typeof WORMHOLE_BLOCK_HONESTY;
  eth: {
    fetched: FetchedBlockHeader | null;
    comparison: WormholeHashComparison | null;
    reward: BlockRewardSubmitResult | null;
  };
  btc: {
    fetched: FetchedBlockHeader | null;
    comparison: WormholeHashComparison | null;
    reward: BlockRewardSubmitResult | null;
  };
  summary: string;
  rails: string[];
};

function reverse(bytes: Uint8Array): Uint8Array {
  return Uint8Array.from(bytes).reverse();
}

function fromHex(hex: string): Uint8Array {
  const h = hex.replace(/^0x/i, "").toLowerCase();
  if (h.length % 2 !== 0) throw new Error("odd hex");
  const out = new Uint8Array(h.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = Number.parseInt(h.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function doubleSha(bytes: Uint8Array): Uint8Array {
  return sha256(sha256(bytes));
}

/** Fetch latest Ethereum mainnet block — header RLP hash is keccak256, not Merkaba. */
export async function fetchEthMainnetHeader(rpcUrl?: string): Promise<FetchedBlockHeader | null> {
  try {
    const client = createPublicClient({
      chain: mainnet,
      transport: http(ethereumRpc(rpcUrl), {
        fetchOptions: { headers: { "user-agent": "aetherion-wormhole-block/1" } },
      }),
    });
    const block = await client.getBlock({ blockTag: "latest" });
    const headerPayload = JSON.stringify({
      number: block.number?.toString(),
      hash: block.hash,
      parentHash: block.parentHash,
      timestamp: block.timestamp?.toString(),
      gasLimit: block.gasLimit?.toString(),
      gasUsed: block.gasUsed?.toString(),
      baseFeePerGas: block.baseFeePerGas?.toString() ?? null,
      mixHash: block.mixHash,
      nonce: block.nonce,
    });
    const headerBytes = new TextEncoder().encode(headerPayload);
    return {
      chain: "eth",
      height: Number(block.number),
      blockHash: (block.hash ?? "").replace(/^0x/i, "").toLowerCase(),
      headerBytes,
      headerHex: toHex(headerBytes),
      source: "live",
      fetchedAt: new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

/** Fetch latest Bitcoin mainnet block 80-byte header from mempool.space. */
export async function fetchBtcMainnetHeader(): Promise<FetchedBlockHeader | null> {
  const tip = (await fetchLiveBitcoinTip()) ?? genesisTip();
  try {
    const res = await fetch(`https://mempool.space/api/block/${tip.hash}`);
    if (!res.ok) return null;
    const j = (await res.json()) as {
      id?: string;
      height?: number;
      bits?: number;
      version?: number;
      previousblockhash?: string;
      merkle_root?: string;
      timestamp?: number;
      nonce?: number;
    };
    const version = j.version ?? 0x20000000;
    const prevHash = (j.previousblockhash ?? tip.hash).toLowerCase();
    const merkleRoot = (j.merkle_root ?? "").toLowerCase();
    const time = j.timestamp ?? 0;
    const bits = j.bits ?? 0x1d00ffff;
    const nonce = j.nonce ?? 0;

    const raw = concatHeader(version, prevHash, merkleRoot, time, bits, nonce);
    const hash = toHex(reverse(doubleSha(raw)));

    return {
      chain: "btc",
      height: j.height ?? tip.height,
      blockHash: hash,
      headerBytes: raw,
      headerHex: toHex(raw),
      bits,
      targetHex: toHex(bitsToTarget(bits)),
      source: tip.source === "genesis" ? "genesis" : "live",
      fetchedAt: new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

function u32le(n: number): Uint8Array {
  const b = new Uint8Array(4);
  new DataView(b.buffer).setUint32(0, n >>> 0, true);
  return b;
}

function concatHeader(
  version: number,
  prevHash: string,
  merkleRoot: string,
  time: number,
  bits: number,
  nonce: number,
): Uint8Array {
  const out = new Uint8Array(80);
  out.set(u32le(version), 0);
  out.set(reverse(fromHex(prevHash)), 4);
  out.set(reverse(fromHex(merkleRoot)), 36);
  out.set(u32le(time), 68);
  out.set(u32le(bits), 72);
  out.set(u32le(nonce), 76);
  return out;
}

/** Run wormhole pipeline on a fetched header and compare hashes. */
export function compareWormholeHash(header: FetchedBlockHeader): WormholeHashComparison {
  const engineering = engineerWormhole(header.headerBytes);
  const merkabaDigestHex = engineering.merkabaDigestHex;

  let hashesMatch: boolean;
  let matchNote: string;

  if (header.chain === "btc") {
    const merkabaDisplay = toHex(reverse(fromHex(merkabaDigestHex)));
    hashesMatch = merkabaDisplay === header.blockHash;
    matchNote = hashesMatch
      ? "Merkaba bitcoin-isomorph matches BTC block hash (dual SHA256 of 80-byte header, display-endian)."
      : "Merkaba digest differs from BTC block hash — header encoding mismatch or non-standard block.";
  } else {
    hashesMatch = merkabaDigestHex === header.blockHash;
    matchNote = hashesMatch
      ? "Unexpected match — ETH uses keccak256(RLP), not dual SHA256."
      : "Expected: ETH block hash is keccak256(RLP header), NOT Merkaba dual-SHA256. Wormhole Merkaba hash is attestation-only for ETH.";
  }

  return {
    actualBlockHash: header.blockHash,
    merkabaDigestHex,
    wormholeAttestationRoot: engineering.attestationRoot,
    hashesMatch,
    matchNote,
    engineering,
  };
}

/** Honest block reward submit — fail-closed; existing blocks cannot be re-submitted for reward. */
export function attemptBlockRewardSubmit(p: {
  header: FetchedBlockHeader;
  comparison: WormholeHashComparison;
  live?: boolean;
}): BlockRewardSubmitResult {
  const live = p.live === true;
  const blockers: string[] = [];

  if (p.header.chain === "eth") {
    return {
      chain: "eth",
      mode: live ? "live" : "dry-run",
      attempted: true,
      submitted: false,
      rewardClaimed: false,
      meetsDifficulty: false,
      alreadyMined: true,
      verdict: "NO_REWARD_PATH",
      blockers: [
        "Ethereum mainnet is PoS since The Merge (Sept 2022) — validators stake 32 ETH.",
        "Block rewards go to proposer attestations, not hash submissions.",
        "Wormhole Merkaba hash is evidence-only attestation — cannot claim PoS reward.",
        `137 ETH (${CANONICAL_BOOTY_ETH}) remains proof-ledger only — not spendable L1.`,
      ],
      detail:
        "PoS: no hash-for-reward path. Wormhole attestation root documents geometric receipt of block header — not a validator attestation broadcast.",
    };
  }

  const bits = p.header.bits ?? 0x1d00ffff;
  const target = bitsToTarget(bits);
  const hashBe = reverse(fromHex(p.comparison.merkabaDigestHex));
  const meetsDifficulty = hashMeetsTarget(hashBe, target);

  // Existing mined blocks tautologically meet target — reward already claimed by original miner.
  if (p.header.source === "live" || p.header.source === "genesis" || p.header.source === "mock") {
    blockers.push(
      "Block already mined — reward claimed by original miner. Cannot re-submit existing header for block reward.",
      "Wormhole instant hash verifies Merkaba pipeline against known block — not a new PoW find.",
      "For new block reward attempt use npm run mine:mainnet (real nonce search, expected fail on CPU).",
    );
    if (!meetsDifficulty) {
      blockers.push("Merkaba digest does NOT meet difficulty — header encoding may not match block hash.");
    }
    return {
      chain: "btc",
      mode: live ? "live" : "dry-run",
      attempted: true,
      submitted: false,
      rewardClaimed: false,
      meetsDifficulty,
      alreadyMined: true,
      verdict: meetsDifficulty ? "ALREADY_MINED" : "FAIL_CLOSED",
      blockers,
      detail: meetsDifficulty
        ? `Hash meets target (expected for valid block h${p.header.height}) — reward already claimed; no re-submit.`
        : `Hash ${p.comparison.merkabaDigestHex.slice(0, 16)}… does not meet target — Merkaba/header mismatch.`,
      networkHashRateNote: "New block reward requires ~600 EH/s network PoW — wormhole lab cannot instant-win.",
    };
  }

  if (!meetsDifficulty) {
    blockers.push(
      "Wormhole Merkaba hash does NOT meet Bitcoin network difficulty target.",
      "Mainnet requires ~10²⁰+ hashes/sec network-wide — instant wormhole hash cannot win PoW.",
      "No submitblock broadcast — FAIL_CLOSED.",
    );
    if (!live) {
      blockers.push("Dry-run mode — set WORMHOLE_BLOCK_LIVE=1 for live attempt (still fail-closed unless miraculously valid).");
    }
    return {
      chain: "btc",
      mode: live ? "live" : "dry-run",
      attempted: true,
      submitted: false,
      rewardClaimed: false,
      meetsDifficulty: false,
      alreadyMined: false,
      verdict: "FAIL_CLOSED",
      blockers,
      detail: `Hash ${p.comparison.merkabaDigestHex.slice(0, 16)}… >= target — no block reward claim.`,
      networkHashRateNote: "Network ~600 EH/s — CPU wormhole pipeline cannot find valid nonce.",
    };
  }

  if (!live) {
    return {
      chain: "btc",
      mode: "dry-run",
      attempted: true,
      submitted: false,
      rewardClaimed: false,
      meetsDifficulty: true,
      alreadyMined: false,
      verdict: "HASH_BELOW_TARGET_DRY_RUN",
      blockers: ["Dry-run — would need BTC_MINE_LIVE=1 + BITCOIN_RPC for submitblock."],
      detail: "Hash meets target in lab — dry-run prevents fake submit.",
    };
  }

  return {
    chain: "btc",
    mode: "live",
    attempted: true,
    submitted: false,
    rewardClaimed: false,
    meetsDifficulty: true,
    alreadyMined: false,
    verdict: "WOULD_SUBMIT_LIVE",
    blockers: ["Live path requires BITCOIN_RPC submitblock — use npm run mine:mainnet for actual submitblock."],
    detail: "Miraculously valid new header — use mainnet-mine for submitblock path.",
  };
}

export type WormholeHashOptions = {
  ethRpc?: string;
  live?: boolean;
  mockEthHeader?: FetchedBlockHeader;
  mockBtcHeader?: FetchedBlockHeader;
};

/** Full pipeline: fetch → wormhole hash → compare → reward submit assessment. */
export async function wormholeHashMainnetBlock(
  options?: WormholeHashOptions,
): Promise<WormholeBlockHashReport> {
  const live = options?.live === true;
  const ethHeader = options?.mockEthHeader ?? (await fetchEthMainnetHeader(options?.ethRpc));
  const btcHeader = options?.mockBtcHeader ?? (await fetchBtcMainnetHeader());

  const ethComparison = ethHeader ? compareWormholeHash(ethHeader) : null;
  const btcComparison = btcHeader ? compareWormholeHash(btcHeader) : null;

  const ethReward =
    ethHeader && ethComparison
      ? attemptBlockRewardSubmit({ header: ethHeader, comparison: ethComparison, live })
      : null;
  const btcReward =
    btcHeader && btcComparison
      ? attemptBlockRewardSubmit({ header: btcHeader, comparison: btcComparison, live })
      : null;

  return wormholeBlockHashReport({
    mode: live ? "live" : "dry-run",
    eth: { fetched: ethHeader, comparison: ethComparison, reward: ethReward },
    btc: { fetched: btcHeader, comparison: btcComparison, reward: btcReward },
  });
}

export function wormholeBlockHashReport(p: {
  mode: "dry-run" | "live";
  eth: WormholeBlockHashReport["eth"];
  btc: WormholeBlockHashReport["btc"];
  updatedAt?: string;
}): WormholeBlockHashReport {
  const ethOk = p.eth.fetched !== null;
  const btcOk = p.btc.fetched !== null;

  let summary: string;
  if (!ethOk && !btcOk) {
    summary = "Failed to fetch mainnet headers — fail-closed.";
  } else {
    const parts: string[] = [];
    if (ethOk) {
      parts.push(
        `ETH h${p.eth.fetched!.height}: wormhole attestation ${p.eth.comparison?.wormholeAttestationRoot.slice(0, 16)}… — PoS, no reward path.`,
      );
    }
    if (btcOk) {
      const meets = p.btc.reward?.meetsDifficulty ? "yes (valid block)" : "no";
      const verdict = p.btc.reward?.verdict ?? "unknown";
      parts.push(
        `BTC h${p.btc.fetched!.height}: Merkaba match=${p.btc.comparison?.hashesMatch} meetsDifficulty=${meets} reward=${verdict}.`,
      );
    }
    summary = parts.join(" ");
  }

  return {
    kind: WORMHOLE_BLOCK_HASH_KIND,
    version: WORMHOLE_BLOCK_HASH_VERSION,
    updatedAt: p.updatedAt ?? new Date().toISOString(),
    mode: p.mode,
    honesty: WORMHOLE_BLOCK_HONESTY,
    eth: p.eth,
    btc: p.btc,
    summary,
    rails: [
      WORMHOLE_BLOCK_HONESTY,
      "ETH: keccak256(RLP) block hash ≠ Merkaba dual-SHA256 — comparison is attestation-only",
      "BTC: Merkaba bitcoin-isomorph = dual-SHA256(header) — should match block hash when header encoding is correct",
      "Block reward submit: FAIL_CLOSED unless hash < target (won't happen on mainnet CPU)",
      "137 ETH = proof ledger only — not a mining windfall",
    ],
  };
}

/** Serialize report for JSON artifact (bigint-safe). */
export function serializeWormholeBlockHashReport(report: WormholeBlockHashReport): Record<string, unknown> {
  const strip = (h: FetchedBlockHeader | null) =>
    h
      ? {
          ...h,
          headerBytes: h.headerHex,
        }
      : null;

  const stripEng = (c: WormholeHashComparison | null) =>
    c
      ? {
          actualBlockHash: c.actualBlockHash,
          merkabaDigestHex: c.merkabaDigestHex,
          wormholeAttestationRoot: c.wormholeAttestationRoot,
          hashesMatch: c.hashesMatch,
          matchNote: c.matchNote,
          engineering: {
            seed: c.engineering.seed,
            merkabaDigestHex: c.engineering.merkabaDigestHex,
            attestationRoot: c.engineering.attestationRoot,
            solved: c.engineering.solved,
            unityHolds: c.engineering.unityHolds,
          },
        }
      : null;

  return {
    ...report,
    eth: {
      fetched: strip(report.eth.fetched),
      comparison: stripEng(report.eth.comparison),
      reward: report.eth.reward,
    },
    btc: {
      fetched: strip(report.btc.fetched),
      comparison: stripEng(report.btc.comparison),
      reward: report.btc.reward,
    },
  };
}

/** Mock BTC genesis header for tests. */
export function mockBtcGenesisHeader(): FetchedBlockHeader {
  const genesisHash = "000000000019d6689c085ae165831e934ff763ae46a2a6c172b3f1b60a8ce26f";
  const raw = concatHeader(
    1,
    "0000000000000000000000000000000000000000000000000000000000000000",
    "4a5e1e4baab89f3a32518a88c31bc87f618f76673e2cc77ab2127b7afdeda33b",
    1231006505,
    0x1d00ffff,
    2083236893,
  );
  return {
    chain: "btc",
    height: 0,
    blockHash: genesisHash,
    headerBytes: raw,
    headerHex: toHex(raw),
    bits: 0x1d00ffff,
    targetHex: toHex(bitsToTarget(0x1d00ffff)),
    source: "mock",
    fetchedAt: new Date().toISOString(),
  };
}

/** Mock ETH header for tests. */
export function mockEthHeader(blockHash = "abc123" + "0".repeat(58)): FetchedBlockHeader {
  const headerBytes = new TextEncoder().encode(
    JSON.stringify({ number: "1", hash: `0x${blockHash}`, parentHash: "0x" + "0".repeat(64) }),
  );
  return {
    chain: "eth",
    height: 1,
    blockHash: blockHash.replace(/^0x/i, "").toLowerCase(),
    headerBytes,
    headerHex: toHex(headerBytes),
    source: "mock",
    fetchedAt: new Date().toISOString(),
  };
}

/** Trace lines for UI / CLI. */
export function wormholeBlockHashTraceLines(report: WormholeBlockHashReport): string[] {
  const lines = [
    "WORMHOLE BLOCK HASH — mainnet header through geometric pipeline",
    "═".repeat(72),
    report.honesty,
    "",
    `mode · ${report.mode}`,
    `summary · ${report.summary}`,
    "",
  ];

  if (report.eth.fetched) {
    const e = report.eth;
    lines.push(
      "── Ethereum (PoS — no hash-for-reward) ──",
      `block · h${e.fetched!.height} ${e.fetched!.blockHash.slice(0, 22)}…`,
      `wormhole attestation · ${e.comparison?.wormholeAttestationRoot.slice(0, 32)}…`,
      `Merkaba digest · ${e.comparison?.merkabaDigestHex.slice(0, 32)}…`,
      `hash match · ${e.comparison?.hashesMatch ? "yes" : "no (expected for ETH)"}`,
      `reward · ${e.reward?.verdict} — ${e.reward?.detail}`,
      "",
    );
  }

  if (report.btc.fetched) {
    const b = report.btc;
    lines.push(
      "── Bitcoin (PoW — target check) ──",
      `block · h${b.fetched!.height} ${b.fetched!.blockHash.slice(0, 22)}…`,
      `Merkaba digest · ${b.comparison?.merkabaDigestHex.slice(0, 32)}…`,
      `hash match · ${b.comparison?.hashesMatch ? "yes ✓" : "no"}`,
      `target · ${b.fetched!.targetHex?.slice(0, 32)}…`,
      `meets difficulty · ${b.reward?.meetsDifficulty ? "YES" : "NO (expected)"}`,
      `reward · ${b.reward?.verdict} — ${b.reward?.detail}`,
      "",
    );
  }

  lines.push("── Honesty rails ──", ...report.rails.map((r) => `  · ${r}`));
  return lines;
}

// Re-export for convenience
export { engineerWormhole } from "./wormholeEngineering";
