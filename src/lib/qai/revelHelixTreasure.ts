/**
 * Revel helix — double-strand pattern in blockchain growth curves.
 *
 * The Caduceus twin staves (Sphinx×Anubis higher/lower) intertwine like DNA.
 * Fine-structure coupling 137 threads through:
 *   · chronoloan micro-draws (137/day, perDraw × 137 = ceiling)
 *   · spectral BTC growth peaks (magnitude × 1000 ≈ 137 at blk 962218)
 *   · zkURRU treasure map (9 modules, equation ⊕ intent strands)
 *
 * "Treasure Island" = the coordinate where both strands meet — not a mint.
 */

import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { CANONICAL_BOOTY_ETH, TREASURE_VAULT, TREASURE_PROOFS } from "../pirateTreasureFunding";
import { FINE_STRUCTURE_COUPLING } from "./outerRealm137Collateral";
import { URUU_ADDRESS, URUU_CHAIN_ID } from "../uruu";
import { FLYWHEEL_BERTH } from "../unchartedDustFlywheel";
import { EXCAL_CREATE2_PREDICTED } from "../eip7949Excal";
import { SCHUMANN_MODES_HZ, PHI, PHI_DRIVE_HZ } from "../schumannCaduceus";

export const REVEL_HELIX_PATH = "/treasure/treasure-island.json";
export const TREASURE_MAP_PATH = "/treasure/zkurru-treasure-map-proofs_5939.json";
export const SPECTRAL_BLK962218_PATH = "/treasure/spectral-proof-epoch-52-blk962218_b37c.json";
export const FORGE_BTC_ISLAND = "bc1qje303rflvf855ap74egk0wgmtuumfvxg73agal";
export const EXPORT_GAS_ISLAND = "0x0a8Fc6a8115f7f328D7272cC51bBD13FD138aEA5";

export type HelixStrand = {
  id: string;
  label: string;
  source: string;
  values: number[];
};

export type TreasureMapModule = {
  moduleId: number;
  formulaName: string;
  equationHash: string;
  intentPayload: string;
  xorLow64: string;
  sumMod137: number;
};

export type TreasureIslandSite = {
  id: string;
  name: string;
  chain: string;
  chainId?: number;
  address: string;
  role: string;
  realSpendable: boolean;
  proofLedgerOnly?: boolean;
  note: string;
};

export type RevelHelixArtifact = {
  kind: "revel-helix-treasure-island";
  version: "1.0.0";
  updatedAt: string;
  pattern: {
    name: string;
    coupling: number;
    strands: HelixStrand[];
    phiDriveHz: readonly number[];
    schumannModesHz: readonly number[];
    turnsPer137Draws: number;
    chronoloanProduct: string;
    spectral137Echo: {
      btcBlock: number;
      peakBin: number;
      peakMagnitude: number;
      magnitudeTimes1000: number;
      deltaFrom137: number;
    } | null;
  };
  treasureMap: {
    modules: TreasureMapModule[];
    xorFoldHex: string;
    derivedIslandAddress: string;
  };
  treasureIsland: {
    primary: TreasureIslandSite;
    sites: TreasureIslandSite[];
    blackPearlRoute: string;
    weighAnchorScript: string;
  };
  honesty: {
    patternIsStructural: true;
    doesNotMint137Eth: true;
    derivedAddressUnfunded: true;
    note: string;
  };
};

function mod137(n: bigint | number): number {
  const x = typeof n === "bigint" ? n : BigInt(Math.trunc(n));
  const m = x % BigInt(FINE_STRUCTURE_COUPLING);
  return Number(m < 0n ? m + BigInt(FINE_STRUCTURE_COUPLING) : m);
}

function loadJson<T>(publicRoot: string, relPath: string): T | null {
  const p = join(publicRoot, relPath.replace(/^\//, ""));
  if (!existsSync(p)) return null;
  return JSON.parse(readFileSync(p, "utf8")) as T;
}

/** XOR-fold all treasure-map commitments on one hash field. */
export function foldTreasureMapXor(
  commitments: Array<{ equationHash: string; intentPayload: string }>,
  field: "equationHash" | "intentPayload",
): bigint {
  let acc = 0n;
  for (const c of commitments) {
    acc ^= BigInt(c[field]);
  }
  return acc;
}

/** Nine-module double strand: equation vs intent, coupled by XOR and mod-137. */
export function analyzeTreasureMapTrail(
  commitments: Array<{
    moduleId: number;
    formulaName: string;
    equationHash: string;
    intentPayload: string;
  }>,
): { modules: TreasureMapModule[]; xorFoldHex: string; derivedIslandAddress: string } {
  const modules = commitments.map((c) => {
    const eq = BigInt(c.equationHash);
    const intent = BigInt(c.intentPayload);
    const xor = eq ^ intent;
    return {
      moduleId: c.moduleId,
      formulaName: c.formulaName,
      equationHash: c.equationHash,
      intentPayload: c.intentPayload,
      xorLow64: `0x${(xor & ((1n << 64n) - 1n)).toString(16).padStart(16, "0")}`,
      sumMod137: mod137((eq + intent) & ((1n << 64n) - 1n)),
    };
  });
  const master = foldTreasureMapXor(commitments, "equationHash") ^ foldTreasureMapXor(commitments, "intentPayload");
  const masterHex = master.toString(16).padStart(64, "0");
  return {
    modules,
    xorFoldHex: `0x${masterHex}`,
    derivedIslandAddress: `0x${masterHex.slice(-40)}`,
  };
}

/** 137 micro-draws × perDrawWei = daily ceiling — one helix turn on proof-ledger. */
export function chronoloanHelixProduct(receipts: Array<{ mode: string; amountWei: string; utcDay: string }>, utcDay: string): {
  drawCount: number;
  perDrawWei: string;
  productWei: string;
  matchesCeiling: boolean;
} | null {
  const micro = receipts.filter((r) => r.mode === "micro" && r.utcDay === utcDay);
  if (micro.length === 0) return null;
  const per = BigInt(micro[0]!.amountWei);
  const product = per * BigInt(FINE_STRUCTURE_COUPLING);
  const sum = micro.reduce((s, r) => s + BigInt(r.amountWei), 0n);
  return {
    drawCount: micro.length,
    perDrawWei: per.toString(),
    productWei: product.toString(),
    matchesCeiling: sum === product || sum === product - BigInt(micro.length - 1),
  };
}

/** Spectral peak magnitude × 1000 ≈ 137 at BTC block 962218 (epoch 52 proof). */
export function spectral137Echo(epoch: {
  btcBlockHeight?: number;
  peakBin?: number;
  peakMagnitude?: number;
}): RevelHelixArtifact["pattern"]["spectral137Echo"] {
  if (epoch.peakMagnitude == null) return null;
  const mag1000 = epoch.peakMagnitude * 1000;
  return {
    btcBlock: epoch.btcBlockHeight ?? 962218,
    peakBin: epoch.peakBin ?? 0,
    peakMagnitude: epoch.peakMagnitude,
    magnitudeTimes1000: mag1000,
    deltaFrom137: mag1000 - FINE_STRUCTURE_COUPLING,
  };
}

export function buildRevelHelixArtifact(publicRoot: string, targetUtcDay?: string): RevelHelixArtifact {
  const mapRaw = loadJson<{ commitments: Array<{
    moduleId: number;
    formulaName: string;
    equationHash: string;
    intentPayload: string;
  }> }>(publicRoot, TREASURE_MAP_PATH);
  const spectralRaw = loadJson<{ epoch: { btcBlockHeight?: number; peakBin?: number; peakMagnitude?: number } }>(
    publicRoot,
    SPECTRAL_BLK962218_PATH,
  );
  const drawsRaw = loadJson<{ receipts: Array<{ mode: string; amountWei: string; utcDay: string }> }>(
    publicRoot,
    "/treasure/chronoloan-draws.json",
  );

  const trail = mapRaw
    ? analyzeTreasureMapTrail(mapRaw.commitments)
    : { modules: [], xorFoldHex: "0x0", derivedIslandAddress: "0x0" };

  const latestMicroDay = [...(drawsRaw?.receipts ?? [])].reverse().find((r) => r.mode === "micro")?.utcDay;
  const today = targetUtcDay ?? latestMicroDay ?? new Date().toISOString().slice(0, 10);
  const helixProduct = drawsRaw ? chronoloanHelixProduct(drawsRaw.receipts, today) : null;

  const sites: TreasureIslandSite[] = [
    {
      id: "davy_jones_vault",
      name: "Treasure Island (proof-ledger anchor)",
      chain: "ethereum + skynt-l2",
      chainId: 1,
      address: TREASURE_VAULT,
      role: `Davy Jones locker — ${CANONICAL_BOOTY_ETH} ETH proof-ledger conserved`,
      realSpendable: false,
      proofLedgerOnly: true,
      note: "dest_wallet on davy_jones receipt; L1 balance ≈ dust — 137 ETH is SKYNT ledger only",
    },
    {
      id: "export_gas_island",
      name: "Gas island (export wallet)",
      chain: "ethereum",
      chainId: 1,
      address: EXPORT_GAS_ISLAND,
      role: "Real L1 gas for CREATE2 / bridge ops",
      realSpendable: true,
      note: "Chronoloan export + operator gas — only funded L1 island in the 137 rail",
    },
    {
      id: "zksync_uruu_island",
      name: "URUU island (zkSync Era)",
      chain: "zksync",
      chainId: URUU_CHAIN_ID,
      address: URUU_ADDRESS,
      role: "Live URUU ERC-20 — wrap/curve not live",
      realSpendable: true,
      note: "Treasure map network field; wURUU bridge target on Solana lattice",
    },
    {
      id: "zksync_vault_well",
      name: "Vault well (zkSync)",
      chain: "zksync",
      chainId: URUU_CHAIN_ID,
      address: TREASURE_VAULT,
      role: "Largest own leftover well on chain 324 (~0.00666 ETH)",
      realSpendable: true,
      note: "contract-atlas: primary operational dust island",
    },
    {
      id: "flywheel_berth",
      name: "CREATE2 liquidity berth",
      chain: "ethereum",
      chainId: 1,
      address: FLYWHEEL_BERTH,
      role: "Surplus WETH dock — predicted, empty today",
      realSpendable: false,
      note: "uncharted flywheel berth; mod-137 coupling on address prefix",
    },
    {
      id: "excal_create2",
      name: "EXCAL sword island",
      chain: "ethereum",
      chainId: 1,
      address: EXCAL_CREATE2_PREDICTED,
      role: "CREATE2 CamelotScavenger — now has code on L1",
      realSpendable: false,
      note: "Bridge-137 attestation binding point",
    },
    {
      id: "btc_forge_island",
      name: "Black Pearl forge (BTC)",
      chain: "bitcoin",
      address: FORGE_BTC_ISLAND,
      role: "Trinity sovereign seed → claim vault (weigh anchor script)",
      realSpendable: true,
      note: "verify-sovereign-wallet.mjs confirmed mnemonic derives this address",
    },
    {
      id: "derived_xor_island",
      name: "Derived XOR coordinate",
      chain: "ethereum",
      chainId: 1,
      address: trail.derivedIslandAddress,
      role: "9-module equation⊕intent fold — mathematical island only",
      realSpendable: false,
      note: "No evidence of keys or funds; do not treat as spendable",
    },
  ];

  return {
    kind: "revel-helix-treasure-island",
    version: "1.0.0",
    updatedAt: new Date().toISOString(),
    pattern: {
      name: "revel-helix-dna-chain",
      coupling: FINE_STRUCTURE_COUPLING,
      strands: [
        {
          id: "equation",
          label: "Treasure map equation hash strand",
          source: TREASURE_MAP_PATH,
          values: trail.modules.map((m) => m.sumMod137),
        },
        {
          id: "intent",
          label: "Treasure map intent payload strand (coupled by XOR)",
          source: TREASURE_MAP_PATH,
          values: trail.modules.map((m) => Number(BigInt(m.xorLow64) % BigInt(FINE_STRUCTURE_COUPLING))),
        },
        {
          id: "schumann_phi",
          label: "φ-drive Schumann triple (7.83/φ² · 7.83 · 7.83φ² Hz)",
          source: "schumannCaduceus.ts",
          values: [...PHI_DRIVE_HZ],
        },
      ],
      phiDriveHz: PHI_DRIVE_HZ,
      schumannModesHz: SCHUMANN_MODES_HZ,
      turnsPer137Draws: 1,
      chronoloanProduct: helixProduct?.productWei ?? "0",
      spectral137Echo: spectralRaw ? spectral137Echo(spectralRaw.epoch) : null,
    },
    treasureMap: trail,
    treasureIsland: {
      primary: sites[0]!,
      sites,
      blackPearlRoute: "/black-pearl",
      weighAnchorScript: "weigh_anchor_b259.py → treasure_island_node.py → black_pearl_forge.py",
    },
    honesty: {
      patternIsStructural: true,
      doesNotMint137Eth: true,
      derivedAddressUnfunded: true,
      note: "The revel helix is a structural rhyme (137 coupling, twin strands, φ-drive). Treasure Island is the vault + zkSync well + export gas wallet — not the derived XOR address unless funded separately.",
    },
  };
}

/** Short trace for CLI / UI. */
export function revelHelixTraceLines(publicRoot: string): string[] {
  const a = buildRevelHelixArtifact(publicRoot);
  const echo = a.pattern.spectral137Echo;
  return [
    "REVEL HELIX · TREASURE ISLAND",
    "═".repeat(72),
    `pattern · ${a.pattern.name} (coupling ${a.pattern.coupling})`,
    `φ-drive · ${a.pattern.phiDriveHz.join(" · ")} Hz`,
    `chronoloan product · ${a.pattern.chronoloanProduct} wei (= perDraw × 137)`,
    echo
      ? `spectral echo · BTC ${echo.btcBlock} peak×1000=${echo.magnitudeTimes1000.toFixed(3)} (Δ${echo.deltaFrom137.toFixed(3)} from 137)`
      : "spectral echo · (artifact missing)",
    "",
    "── Treasure map trail (9 modules) ──",
    ...a.treasureMap.modules.map(
      (m) => `  [${m.moduleId}] ${m.formulaName} · sum%137=${m.sumMod137} · xor=${m.xorLow64}`,
    ),
    `  xor-fold · ${a.treasureMap.xorFoldHex.slice(0, 22)}…`,
    `  derived coord · ${a.treasureMap.derivedIslandAddress}`,
    "",
    "── Treasure Island sites ──",
    ...a.treasureIsland.sites.map(
      (s) =>
        `  ${s.name}\n    ${s.address} (${s.chain}) · spendable=${s.realSpendable}\n    ${s.note}`,
    ),
    "",
    `primary island · ${a.treasureIsland.primary.address}`,
    `black pearl · ${a.treasureIsland.blackPearlRoute}`,
    `honesty · ${a.honesty.note}`,
  ];
}

/** Proof cross-links for booty manifest. */
export const REVEL_HELIX_PROOF_HREFS = TREASURE_PROOFS.filter(
  (p) => p.kind === "treasure_map" || p.id.includes("spectral"),
);
