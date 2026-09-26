/**
 * The Pirate Surprise — booty conserved in Davy Jones locker, not minted on L1.
 *
 * Binds canonical booty manifest + Davy Jones receipt + unity continuity chain
 * into one nautical reveal. Interactive only — proof-ledger, not spendable wei.
 */

import { keccak256, stringToHex, type Hex } from "viem";
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  CANONICAL_BOOTY_ETH,
  TREASURE_VAULT,
  TREASURE_PROOFS,
} from "../pirateTreasureFunding";
import { BLACK_PEARL, CAPTAIN_CALLSIGN, CREW_MOTTO } from "../blackPearl";

export const PIRATE_SURPRISE_KIND = "pirate-surprise";
export const PIRATE_SURPRISE_VERSION = "1.0.0";
export const PIRATE_SURPRISE_PATH = "/treasure/surprise/pirate-surprise.json";
export const PIRATE_SURPRISE_HTML = "/treasure/surprise/pirate-surprise.html";
export const PIRATE_SURPRISE_PREFIX = "AETHERION_PIRATE_SURPRISE_v1";

/** 137190325 wei — canonical booty digits echoed on L1 value lane (not 137 ETH). */
export const PIRATE_INSCRIPTION_WEI = 137_190_325n;

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../../..");

function loadJson<T>(rel: string): T | null {
  const p = join(ROOT, rel.replace(/^\//, ""));
  if (!existsSync(p)) return null;
  return JSON.parse(readFileSync(p, "utf8")) as T;
}

export type PirateSurpriseBinding = {
  canonicalBootyEth: number;
  vault: string;
  davyJonesProofHash: string;
  jForwardEth: number;
  jBackwardEth: number;
  unitySeal: Hex;
  conserved: boolean;
};

export function buildPirateSurprisePreimage(input: PirateSurpriseBinding): string {
  return [
    "pirate-surprise:v1",
    `booty=${input.canonicalBootyEth}`,
    `vault=${input.vault.toLowerCase()}`,
    `davyProof=${input.davyJonesProofHash.toLowerCase()}`,
    `jForward=${input.jForwardEth}`,
    `jBackward=${input.jBackwardEth}`,
    `unitySeal=${input.unitySeal.toLowerCase()}`,
    `conserved=${input.conserved}`,
  ].join("|");
}

export function pirateSurpriseSeal(input: PirateSurpriseBinding): Hex {
  return keccak256(stringToHex(buildPirateSurprisePreimage(input)));
}

export function pirateSurpriseCalldata(input: PirateSurpriseBinding & { seal: Hex }): string {
  return [
    PIRATE_SURPRISE_PREFIX,
    `seal=${input.seal}`,
    `booty=${CANONICAL_BOOTY_ETH}`,
    `vault=${TREASURE_VAULT}`,
    `verdict=CONSERVED`,
  ].join("|");
}

export type PirateSurprise = {
  kind: typeof PIRATE_SURPRISE_KIND;
  version: typeof PIRATE_SURPRISE_VERSION;
  updatedAt: string;
  title: string;
  captain: string;
  ship: string;
  motto: string;
  revelation: string;
  twist: string;
  greeting: string;
  seals: {
    pirate: Hex;
    vault: string;
    davyJonesProof: string;
    unity: string;
    verdict: string;
  };
  booty: {
    canonicalEth: number;
    jForwardEth: number;
    jBackwardEth: number;
    conserved: boolean;
    proofLedgerOnly: true;
  };
  guardians: string[];
  routes: {
    blackPearl: string;
    bootyManifest: string;
    davyJonesReceipt: string;
    treasureIsland: string;
    unityContinuity: string;
  };
  l1: {
    attempted: boolean;
    txHash: string | null;
    blockNumber: string | null;
    explorer: string | null;
    inscriptionWei: string;
    calldataPreview: string;
    note: string;
  };
  verify: {
    bootyManifest: string;
    treasureIsland: string;
    opens: string;
    command: string;
  };
  honesty: {
    proofLedgerNotL1Wei: true;
    doesNotMint137Eth: true;
    interactiveRevealOnly: true;
    note: string;
  };
};

export function buildPirateSurprise(now = new Date().toISOString()): PirateSurprise {
  const davy = loadJson<{
    proof_hash: string;
    j_forward_eth: number;
    j_backward_eth: number;
    conserved: boolean;
    guardians: string[];
  }>("public/treasure/davy_jones_claim_receipt_1b27d2f7_9a45.json");

  const manifest = loadJson<{ guardians: string[] }>("public/treasure/booty-manifest.json");
  const unity = loadJson<{ seals: { unity: string } }>(
    "public/treasure/surprise/unity-continuity.json",
  );
  const island = loadJson<{ treasureIsland: { blackPearlRoute: string } }>(
    "public/treasure/treasure-island.json",
  );

  const unitySeal = (unity?.seals.unity ?? "0x0") as Hex;
  const binding: PirateSurpriseBinding = {
    canonicalBootyEth: CANONICAL_BOOTY_ETH,
    vault: TREASURE_VAULT,
    davyJonesProofHash: davy?.proof_hash ?? "unknown",
    jForwardEth: davy?.j_forward_eth ?? CANONICAL_BOOTY_ETH,
    jBackwardEth: davy?.j_backward_eth ?? CANONICAL_BOOTY_ETH,
    unitySeal,
    conserved: davy?.conserved ?? true,
  };

  const seal = pirateSurpriseSeal(binding);
  const calldataPreview = pirateSurpriseCalldata({ ...binding, seal });
  const existing = loadJson<{ l1?: PirateSurprise["l1"] }>("public/treasure/surprise/pirate-surprise.json");

  const davyProof = TREASURE_PROOFS.find((p) => p.kind === "davy_jones_receipt");

  return {
    kind: PIRATE_SURPRISE_KIND,
    version: PIRATE_SURPRISE_VERSION,
    updatedAt: now,
    title: "The pirate surprise",
    captain: CAPTAIN_CALLSIGN,
    ship: BLACK_PEARL,
    motto: CREW_MOTTO,
    revelation:
      "Arrr — ye cracked the chest open. Inside: not spendable doubloons, but proof the booty never left the ledger. J_forward = J_backward = 137. The chain keeps what Davy Jones sealed.",
    twist:
      "The real plunder was conservation all along. Seven guardians signed; secp256k1 still holds the keys. Unity continuity led ye here — the map ends at CONSERVED.",
    greeting: "⚓ Ahoy — weigh anchor and read the manifest.",
    seals: {
      pirate: seal,
      vault: TREASURE_VAULT,
      davyJonesProof: davy?.proof_hash ?? "unknown",
      unity: unitySeal,
      verdict: binding.conserved ? "CONSERVED" : "UNKNOWN",
    },
    booty: {
      canonicalEth: CANONICAL_BOOTY_ETH,
      jForwardEth: binding.jForwardEth,
      jBackwardEth: binding.jBackwardEth,
      conserved: binding.conserved,
      proofLedgerOnly: true,
    },
    guardians: manifest?.guardians ?? davy?.guardians ?? [],
    routes: {
      blackPearl: island?.treasureIsland.blackPearlRoute ?? "/black-pearl",
      bootyManifest: "/treasure/booty-manifest.json",
      davyJonesReceipt: davyProof?.href ?? "/treasure/davy_jones_claim_receipt_1b27d2f7_9a45.json",
      treasureIsland: "/treasure/treasure-island.json",
      unityContinuity: "/treasure/surprise/unity-continuity.html",
    },
    l1: existing?.l1?.txHash
      ? { ...existing.l1, calldataPreview, inscriptionWei: PIRATE_INSCRIPTION_WEI.toString() }
      : {
          attempted: false,
          txHash: null,
          blockNumber: null,
          explorer: null,
          inscriptionWei: PIRATE_INSCRIPTION_WEI.toString(),
          calldataPreview,
          note: "npm run surprise:pirate -- --apply to inscribe 137190325 wei booty echo on L1",
        },
    verify: {
      bootyManifest: "open /treasure/booty-manifest.json",
      treasureIsland: "npm run treasure:island",
      opens: PIRATE_SURPRISE_HTML,
      command: "npm run surprise:pirate -- --verify",
    },
    honesty: {
      proofLedgerNotL1Wei: true,
      doesNotMint137Eth: true,
      interactiveRevealOnly: true,
      note: "137.190325 ETH is SKYNT proof-ledger only. L1 inscription moves 137190325 wei (booty echo) minus gas — not canonical booty.",
    },
  };
}

export function pirateSurpriseTraceLines(s: PirateSurprise): string[] {
  return [
    "THE PIRATE SURPRISE",
    "═".repeat(60),
    `${s.ship} · ${s.captain}`,
    "",
    s.revelation,
    "",
    s.twist,
    "",
    `pirate seal · ${s.seals.pirate}`,
    `vault       · ${s.seals.vault}`,
    `davy proof  · ${s.seals.davyJonesProof.slice(0, 18)}…`,
    `booty       · ${s.booty.canonicalEth} ETH (proof-ledger)`,
    `journal     · J_fwd=${s.booty.jForwardEth} · J_bwd=${s.booty.jBackwardEth}`,
    `verdict     · ${s.seals.verdict}`,
    "",
    s.l1.txHash ? `L1 tx · ${s.l1.explorer}` : s.l1.note,
    "",
    `open · ${s.verify.opens}`,
    "",
    s.honesty.note,
  ];
}
