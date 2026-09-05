/**
 * Merkaba-compatible coin registry — honest PoW algorithm matching.
 *
 * Merkaba `bitcoin-isomorph` mode is provably identical to dual SHA-256
 * (SHA256(SHA256(x))) — see public/treasure/merkaba-vs-dual-sha256.json.
 *
 * "Masked as" only works when the chain's consensus PoW IS that exact function.
 * RandomX, Scrypt, Kawpow, Ethash, etc. cannot be Merkaba-masked — pools re-run
 * the canonical VM/hash and reject mismatches (see merkabaRandomXMask.ts).
 */

import {
  dualSha256,
  hexagramSequenceHash,
  toHex,
} from "../sacredGeometry/hexagramSequenceHash";

export const MERKABA_COMPATIBLE_COINS_KIND = "merkaba-compatible-coins";
export const MERKABA_COMPATIBLE_COINS_VERSION = "1.0.0";

export const MERKABA_COMPATIBLE_COINS_HONESTY =
  "Merkaba bitcoin-isomorph equals dual SHA-256 on the same preimage bytes. " +
  "Only SHA256d block-header chains accept Merkaba hash as valid PoW. " +
  "Mainnet BTC/BCH/BSV are ASIC-dominated — CPU has ~0 expected profit. " +
  "Signet/testnet4/regtest and the repo's Tetra-PoW ledger are the honest CPU paths. " +
  "No wrapper crosses algorithm families (RandomX, Scrypt, Kawpow, …).";

/** How well Merkaba hash can stand in for chain PoW. */
export type MerkabaMaskVerdict =
  | "MERKABA_IS_SHA256D"
  | "COMPATIBLE_AUXPOW_SHA256D"
  | "MERKABA_ADJACENT_NOT_IDENTICAL"
  | "CANNOT_MASK_DIFFERENT_ALGO";

/** Honest CPU profitability bucket — not price speculation. */
export type MerkabaProfitabilityTier =
  | "cpu_learning_testnet"
  | "lab_ledger"
  | "asic_mainnet_zero_cpu"
  | "pool_auxpow_merged"
  | "incompatible_zero";

export type MerkabaCompatibleCoin = {
  id: string;
  name: string;
  symbol: string;
  network: "mainnet" | "testnet" | "signet" | "regtest" | "lab";
  algorithm: string;
  /** True when chain PoW is exactly dual SHA-256 on block header bytes. */
  merkabaCompatible: boolean;
  maskVerdict: MerkabaMaskVerdict;
  profitabilityTier: MerkabaProfitabilityTier;
  /** 0–100 honest CPU viability score (not USD). */
  cpuViabilityScore: number;
  poolUrls: string[];
  soloMineable: boolean;
  notes: string[];
  npmScript?: string;
};

export type MerkabaCoinScanEntry = MerkabaCompatibleCoin & {
  rank: number;
  merkabaWorks: boolean;
  recommendedForCpu: boolean;
};

export type MerkabaCompatibleCoinsScan = {
  kind: typeof MERKABA_COMPATIBLE_COINS_KIND;
  version: typeof MERKABA_COMPATIBLE_COINS_VERSION;
  updatedAt: string;
  honesty: typeof MERKABA_COMPATIBLE_COINS_HONESTY;
  proofArtifact: "/treasure/merkaba-vs-dual-sha256.json";
  incompatibleMaskProof: "/treasure/merkaba-randomx-mask.json";
  merkabaIsDualSha256: boolean;
  summary: {
    totalCoins: number;
    merkabaCompatibleCount: number;
    cpuRecommendedCount: number;
    bestCpuCandidateId: string | null;
    bestMainnetCompatibleId: string | null;
  };
  algorithmFamilies: {
    sha256d: { merkabaCompatible: true; examples: string[] };
    singleSha256: { merkabaCompatible: false; note: string };
    randomX: { merkabaCompatible: false; note: string };
    scrypt: { merkabaCompatible: false; note: string };
    ethash: { merkabaCompatible: false; note: string };
    kawpow: { merkabaCompatible: false; note: string };
    tetraPow: { merkabaCompatible: false; note: string; merkabaAdjacent: true };
  };
  ranked: MerkabaCoinScanEntry[];
  compatibleOnly: MerkabaCoinScanEntry[];
  incompatibleExamples: MerkabaCoinScanEntry[];
  recommendations: {
    bestCpuLearning: string[];
    bestLabLedger: string[];
    mainnetCryptographicOnly: string[];
    doNotMask: string[];
  };
};

/** Static registry — curated for PoW family honesty, not market cap chasing. */
export const MERKABA_COIN_REGISTRY: MerkabaCompatibleCoin[] = [
  {
    id: "bitcoin-signet",
    name: "Bitcoin Signet",
    symbol: "sBTC",
    network: "signet",
    algorithm: "SHA256d (block header)",
    merkabaCompatible: true,
    maskVerdict: "MERKABA_IS_SHA256D",
    profitabilityTier: "cpu_learning_testnet",
    cpuViabilityScore: 92,
    poolUrls: ["stratum+tcp://signet.bitcoin.nl:4008"],
    soloMineable: true,
    notes: [
      "Same 80-byte header + SHA256d as mainnet; lower difficulty than testnet4 on many signets.",
      "Best honest path to see Merkaba/dual-SHA256 find a real block header.",
    ],
    npmScript: "compare:merkaba-sha256",
  },
  {
    id: "bitcoin-testnet4",
    name: "Bitcoin Testnet4",
    symbol: "tBTC",
    network: "testnet",
    algorithm: "SHA256d (block header)",
    merkabaCompatible: true,
    maskVerdict: "MERKABA_IS_SHA256D",
    profitabilityTier: "cpu_learning_testnet",
    cpuViabilityScore: 88,
    poolUrls: ["stratum+tcp://testnet4.bitcoin.nl:4008"],
    soloMineable: true,
    notes: ["Current Bitcoin test network; Merkaba hash validates identically to bitcoind."],
  },
  {
    id: "bitcoin-regtest",
    name: "Bitcoin Regtest",
    symbol: "rBTC",
    network: "regtest",
    algorithm: "SHA256d (block header)",
    merkabaCompatible: true,
    maskVerdict: "MERKABA_IS_SHA256D",
    profitabilityTier: "cpu_learning_testnet",
    cpuViabilityScore: 95,
    poolUrls: [],
    soloMineable: true,
    notes: ["Local chain — instant difficulty retarget; ideal for header PoW unit tests."],
  },
  {
    id: "excal-tetra-pow",
    name: "EXCAL Tetra-PoW (lab ledger)",
    symbol: "EXCAL",
    network: "lab",
    algorithm: "TetraHash (4-lane SHA256 XOR mix)",
    merkabaCompatible: false,
    maskVerdict: "MERKABA_ADJACENT_NOT_IDENTICAL",
    profitabilityTier: "lab_ledger",
    cpuViabilityScore: 85,
    poolUrls: [],
    soloMineable: true,
    notes: [
      "Repo-native CPU chain — NOT dual SHA-256; Merkaba orchestrates but does not substitute tetraHash.",
      "Already mineable; pairs with BTC header hunt in mine:merkaba-tetra-btc.",
    ],
    npmScript: "tetra:mine",
  },
  {
    id: "bitcoin-mainnet",
    name: "Bitcoin",
    symbol: "BTC",
    network: "mainnet",
    algorithm: "SHA256d (block header)",
    merkabaCompatible: true,
    maskVerdict: "MERKABA_IS_SHA256D",
    profitabilityTier: "asic_mainnet_zero_cpu",
    cpuViabilityScore: 2,
    poolUrls: [
      "stratum+tcp://stratum.braiins.com:3333",
      "stratum+tcp://btc.foundryusapool.com:3333",
      "stratum+tcp://sha256.poolbinance.com:8888",
    ],
    soloMineable: false,
    notes: [
      "Cryptographically identical to Merkaba bitcoin-isomorph on header bytes.",
      "Network hashrate ~600+ EH/s — CPU expected value ≈ 0.",
    ],
    npmScript: "mine:mainnet",
  },
  {
    id: "bitcoin-cash",
    name: "Bitcoin Cash",
    symbol: "BCH",
    network: "mainnet",
    algorithm: "SHA256d (block header)",
    merkabaCompatible: true,
    maskVerdict: "MERKABA_IS_SHA256D",
    profitabilityTier: "asic_mainnet_zero_cpu",
    cpuViabilityScore: 2,
    poolUrls: ["stratum+tcp://pool.bitcoin.com:3333", "stratum+tcp://bch.viabtc.com:3333"],
    soloMineable: false,
    notes: ["Same header PoW as BTC; ASIC-dominated; Merkaba works but CPU profit ≈ 0."],
  },
  {
    id: "bitcoin-sv",
    name: "Bitcoin SV",
    symbol: "BSV",
    network: "mainnet",
    algorithm: "SHA256d (block header)",
    merkabaCompatible: true,
    maskVerdict: "MERKABA_IS_SHA256D",
    profitabilityTier: "asic_mainnet_zero_cpu",
    cpuViabilityScore: 2,
    poolUrls: ["stratum+tcp://bsv.pool.bitcoin.com:3333"],
    soloMineable: false,
    notes: ["SHA256d header chain; CPU not viable against ASIC farms."],
  },
  {
    id: "ecash",
    name: "eCash",
    symbol: "XEC",
    network: "mainnet",
    algorithm: "SHA256d (block header)",
    merkabaCompatible: true,
    maskVerdict: "MERKABA_IS_SHA256D",
    profitabilityTier: "asic_mainnet_zero_cpu",
    cpuViabilityScore: 2,
    poolUrls: ["stratum+tcp://mining.ecash.network:3333"],
    soloMineable: false,
    notes: ["BCH-fork SHA256d; Merkaba-compatible, ASIC-only in practice."],
  },
  {
    id: "fractal-bitcoin",
    name: "Fractal Bitcoin",
    symbol: "FB",
    network: "mainnet",
    algorithm: "SHA256d (block header)",
    merkabaCompatible: true,
    maskVerdict: "MERKABA_IS_SHA256D",
    profitabilityTier: "asic_mainnet_zero_cpu",
    cpuViabilityScore: 3,
    poolUrls: ["stratum+tcp://fractal.unmineable.com:3333"],
    soloMineable: false,
    notes: ["Newer SHA256d sidechain; still ASIC-class hardware for meaningful shares."],
  },
  {
    id: "namecoin",
    name: "Namecoin",
    symbol: "NMC",
    network: "mainnet",
    algorithm: "SHA256d AuxPoW (merge-mined with BTC)",
    merkabaCompatible: true,
    maskVerdict: "COMPATIBLE_AUXPOW_SHA256D",
    profitabilityTier: "pool_auxpow_merged",
    cpuViabilityScore: 1,
    poolUrls: ["stratum+tcp://btc.solopool.eu:3337", "stratum+tcp://nmc.emercoin.com:3333"],
    soloMineable: false,
    notes: [
      "AuxPoW parent block uses SHA256d — Merkaba matches parent hash work.",
      "Rewards require merge-mining via BTC pool infrastructure; not solo CPU.",
      "SoloPool BTC+NMC: btc.solopool.eu:3337, username btc.worker.nmc",
    ],
  },
  {
    id: "syscoin",
    name: "Syscoin",
    symbol: "SYS",
    network: "mainnet",
    algorithm: "SHA256d merge-mined (AuxPoW)",
    merkabaCompatible: true,
    maskVerdict: "COMPATIBLE_AUXPOW_SHA256D",
    profitabilityTier: "pool_auxpow_merged",
    cpuViabilityScore: 1,
    poolUrls: [],
    soloMineable: false,
    notes: ["Merge-mined with Bitcoin; Merkaba applies to parent SHA256d work only."],
  },
  {
    id: "monero",
    name: "Monero",
    symbol: "XMR",
    network: "mainnet",
    algorithm: "RandomX (rx/0)",
    merkabaCompatible: false,
    maskVerdict: "CANNOT_MASK_DIFFERENT_ALGO",
    profitabilityTier: "incompatible_zero",
    cpuViabilityScore: 0,
    poolUrls: ["gulf.moneroocean.stream:443", "pool.supportxmr.com:443"],
    soloMineable: true,
    notes: [
      "Pools re-run RandomX VM — Merkaba dual SHA-256 always rejected.",
      "Real XMR: mine:merkaba-monero delegates to xmrig (orchestration only).",
    ],
    npmScript: "mine:merkaba-monero",
  },
  {
    id: "litecoin",
    name: "Litecoin",
    symbol: "LTC",
    network: "mainnet",
    algorithm: "Scrypt",
    merkabaCompatible: false,
    maskVerdict: "CANNOT_MASK_DIFFERENT_ALGO",
    profitabilityTier: "incompatible_zero",
    cpuViabilityScore: 0,
    poolUrls: ["stratum+tcp://ltc.f2pool.com:8888"],
    soloMineable: false,
    notes: ["Scrypt memory-hard — unrelated to Merkaba SHA256d."],
  },
  {
    id: "dogecoin",
    name: "Dogecoin",
    symbol: "DOGE",
    network: "mainnet",
    algorithm: "Scrypt (merged with LTC)",
    merkabaCompatible: false,
    maskVerdict: "CANNOT_MASK_DIFFERENT_ALGO",
    profitabilityTier: "incompatible_zero",
    cpuViabilityScore: 0,
    poolUrls: ["stratum+tcp://doge.f2pool.com:8888"],
    soloMineable: false,
    notes: ["Scrypt AuxPoW with Litecoin — Merkaba cannot substitute."],
  },
  {
    id: "ravencoin",
    name: "Ravencoin",
    symbol: "RVN",
    network: "mainnet",
    algorithm: "Kawpow",
    merkabaCompatible: false,
    maskVerdict: "CANNOT_MASK_DIFFERENT_ALGO",
    profitabilityTier: "incompatible_zero",
    cpuViabilityScore: 0,
    poolUrls: ["stratum+tcp://stratum-ravencoin.flypool.org:3333"],
    soloMineable: false,
    notes: ["ProgPoW variant (Kawpow) — GPU algorithm, not SHA256d."],
  },
  {
    id: "ethereum-classic",
    name: "Ethereum Classic",
    symbol: "ETC",
    network: "mainnet",
    algorithm: "Etchash",
    merkabaCompatible: false,
    maskVerdict: "CANNOT_MASK_DIFFERENT_ALGO",
    profitabilityTier: "incompatible_zero",
    cpuViabilityScore: 0,
    poolUrls: ["stratum+tcp://etc.2miners.com:1010"],
    soloMineable: false,
    notes: ["Ethash DAG hash — unrelated to dual SHA-256."],
  },
  {
    id: "zcash",
    name: "Zcash",
    symbol: "ZEC",
    network: "mainnet",
    algorithm: "Equihash",
    merkabaCompatible: false,
    maskVerdict: "CANNOT_MASK_DIFFERENT_ALGO",
    profitabilityTier: "incompatible_zero",
    cpuViabilityScore: 0,
    poolUrls: ["stratum+tcp://zec.f2pool.com:3357"],
    soloMineable: false,
    notes: ["Equihash solution search — not SHA256d."],
  },
  {
    id: "dash",
    name: "Dash",
    symbol: "DASH",
    network: "mainnet",
    algorithm: "X11",
    merkabaCompatible: false,
    maskVerdict: "CANNOT_MASK_DIFFERENT_ALGO",
    profitabilityTier: "incompatible_zero",
    cpuViabilityScore: 0,
    poolUrls: ["stratum+tcp://dash.f2pool.com:5588"],
    soloMineable: false,
    notes: ["11-hash chain — Merkaba mask impossible."],
  },
  {
    id: "decred",
    name: "Decred",
    symbol: "DCR",
    network: "mainnet",
    algorithm: "Blake256",
    merkabaCompatible: false,
    maskVerdict: "CANNOT_MASK_DIFFERENT_ALGO",
    profitabilityTier: "incompatible_zero",
    cpuViabilityScore: 0,
    poolUrls: ["stratum+tcp://dcr.f2pool.com:5730"],
    soloMineable: false,
    notes: ["Blake256 PoW — different hash family."],
  },
];

/** Live check: Merkaba bitcoin-isomorph still matches dualSha256 on sample vector. */
export function verifyMerkabaDualSha256Identity(): boolean {
  const sample = new TextEncoder().encode("merkaba-coin-scan-identity-check");
  const m = toHex(hexagramSequenceHash(sample, { mode: "bitcoin-isomorph" }));
  const d = toHex(dualSha256(sample));
  return m === d;
}

function rankCoin(coin: MerkabaCompatibleCoin): number {
  let score = coin.cpuViabilityScore;
  if (coin.merkabaCompatible) score += 50;
  if (coin.profitabilityTier === "cpu_learning_testnet") score += 30;
  if (coin.profitabilityTier === "lab_ledger") score += 25;
  if (coin.soloMineable && coin.network !== "mainnet") score += 10;
  if (coin.profitabilityTier === "incompatible_zero") score -= 100;
  return score;
}

function toScanEntry(coin: MerkabaCompatibleCoin, rank: number): MerkabaCoinScanEntry {
  const recommendedForCpu =
    coin.merkabaCompatible &&
    (coin.profitabilityTier === "cpu_learning_testnet" ||
      coin.profitabilityTier === "lab_ledger") &&
    coin.cpuViabilityScore >= 80;

  return {
    ...coin,
    rank,
    merkabaWorks: coin.merkabaCompatible && coin.maskVerdict !== "CANNOT_MASK_DIFFERENT_ALGO",
    recommendedForCpu,
  };
}

/**
 * Rank all registry coins by honest CPU viability.
 * Merkaba-compatible testnets and lab ledger lead; mainnet SHA256d works but ≈0 CPU profit.
 */
export function scanMerkabaCompatibleCoins(): MerkabaCompatibleCoinsScan {
  const updatedAt = new Date().toISOString();
  const merkabaIsDualSha256 = verifyMerkabaDualSha256Identity();

  const scored = [...MERKABA_COIN_REGISTRY]
    .map((coin) => ({ coin, score: rankCoin(coin) }))
    .sort((a, b) => b.score - a.score);

  const ranked = scored.map(({ coin }, i) => toScanEntry(coin, i + 1));
  const compatibleOnly = ranked.filter((c) => c.merkabaCompatible);
  const incompatibleExamples = ranked.filter((c) => !c.merkabaCompatible);
  const cpuRecommended = ranked.filter((c) => c.recommendedForCpu);

  const bestCpu = cpuRecommended[0]?.id ?? null;
  const bestMainnet = compatibleOnly.find((c) => c.network === "mainnet")?.id ?? null;

  return {
    kind: MERKABA_COMPATIBLE_COINS_KIND,
    version: MERKABA_COMPATIBLE_COINS_VERSION,
    updatedAt,
    honesty: MERKABA_COMPATIBLE_COINS_HONESTY,
    proofArtifact: "/treasure/merkaba-vs-dual-sha256.json",
    incompatibleMaskProof: "/treasure/merkaba-randomx-mask.json",
    merkabaIsDualSha256,
    summary: {
      totalCoins: ranked.length,
      merkabaCompatibleCount: compatibleOnly.length,
      cpuRecommendedCount: cpuRecommended.length,
      bestCpuCandidateId: bestCpu,
      bestMainnetCompatibleId: bestMainnet,
    },
    algorithmFamilies: {
      sha256d: {
        merkabaCompatible: true,
        examples: ["BTC", "BCH", "BSV", "XEC", "signet", "testnet4"],
      },
      singleSha256: {
        merkabaCompatible: false,
        note: "Single SHA-256 ≠ Merkaba bitcoin-isomorph (which is double SHA-256).",
      },
      randomX: {
        merkabaCompatible: false,
        note: "Monero rx/0 — fail-closed proof in merkaba-randomx-mask.json.",
      },
      scrypt: {
        merkabaCompatible: false,
        note: "Litecoin/Dogecoin — memory-hard Scrypt, not SHA256d.",
      },
      ethash: {
        merkabaCompatible: false,
        note: "ETC Etchash DAG — GPU algorithm.",
      },
      kawpow: {
        merkabaCompatible: false,
        note: "Ravencoin Kawpow — ProgPoW variant.",
      },
      tetraPow: {
        merkabaCompatible: false,
        note: "EXCAL lab chain uses tetraHash (4-lane XOR), not header SHA256d.",
        merkabaAdjacent: true,
      },
    },
    ranked,
    compatibleOnly,
    incompatibleExamples,
    recommendations: {
      bestCpuLearning: ranked
        .filter((c) => c.profitabilityTier === "cpu_learning_testnet")
        .map((c) => c.id),
      bestLabLedger: ranked.filter((c) => c.profitabilityTier === "lab_ledger").map((c) => c.id),
      mainnetCryptographicOnly: compatibleOnly
        .filter((c) => c.profitabilityTier === "asic_mainnet_zero_cpu")
        .map((c) => c.id),
      doNotMask: incompatibleExamples
        .filter((c) => c.maskVerdict === "CANNOT_MASK_DIFFERENT_ALGO")
        .map((c) => c.id),
    },
  };
}

export function merkabaCompatibleCoinsTraceLines(scan: MerkabaCompatibleCoinsScan): string[] {
  const top = scan.ranked.slice(0, 8);
  return [
    "MERKABA COMPATIBLE COINS — honest PoW scan",
    scan.honesty,
    "",
    `merkaba ≡ dual SHA-256 (live check) · ${scan.merkabaIsDualSha256 ? "MATCH" : "MISMATCH"}`,
    `registry · ${scan.summary.totalCoins} coins · ${scan.summary.merkabaCompatibleCount} Merkaba-compatible`,
    `best CPU candidate · ${scan.summary.bestCpuCandidateId ?? "none"}`,
    "",
    "── top ranked (CPU honesty) ──",
    ...top.map(
      (c) =>
        `#${c.rank} ${c.symbol} · ${c.algorithm} · mask=${c.maskVerdict} · ` +
        `tier=${c.profitabilityTier} · cpu=${c.cpuViabilityScore} · works=${c.merkabaWorks}`,
    ),
    "",
    "── SHA256d mainnet (cryptographic match, ASIC-only profit) ──",
    ...scan.recommendations.mainnetCryptographicOnly.map((id) => `· ${id}`),
    "",
    "── do NOT Merkaba-mask ──",
    ...scan.recommendations.doNotMask.slice(0, 6).map((id) => `· ${id}`),
  ];
}
