/**
 * Unity Continuity Surprise — the break you asked for is continuity.
 *
 * Binds hardened receipt + crypto negative lab into one reveal artifact.
 * Symbolic / verifiable — not a cryptographic break.
 */

import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { UNITY_FIELD_EQUATION } from "./unityField";
import { unityFieldReceiptSeal } from "./unityFieldReceipt";

export const UNITY_SURPRISE_KIND = "unity-continuity-surprise";
export const UNITY_SURPRISE_VERSION = "1.0.0";
export const UNITY_SURPRISE_PATH = "/treasure/surprise/unity-continuity.json";
export const UNITY_SURPRISE_HTML = "/treasure/surprise/unity-continuity.html";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../../..");

function loadJson<T>(rel: string): T | null {
  const p = join(ROOT, rel.replace(/^\//, ""));
  if (!existsSync(p)) return null;
  return JSON.parse(readFileSync(p, "utf8")) as T;
}

export type UnityContinuitySurprise = {
  kind: typeof UNITY_SURPRISE_KIND;
  version: typeof UNITY_SURPRISE_VERSION;
  updatedAt: string;
  title: string;
  revelation: string;
  equation: typeof UNITY_FIELD_EQUATION;
  twist: string;
  seals: {
    unity: string;
    bundle: string;
    negativeVerdict: string;
  };
  l1: {
    unityReceipt: string | null;
    unityBlock: string | null;
    walletSurprise: string | null;
    explorerUnity: string | null;
    explorerWallet: string | null;
  };
  verify: {
    negativeLab: string;
    hardened: string;
    unityVerify: string;
    opens: string;
  };
  honesty: {
    notABreak: true;
    surpriseIsContinuity: true;
    note: string;
  };
};

export function buildUnityContinuitySurprise(now = new Date().toISOString()): UnityContinuitySurprise {
  const hardened = loadJson<{
    bundle: { hash: string };
    unity: { seal: string };
    l1: { txHash: string; blockNumber: string; explorer: string };
  }>("public/treasure/unity-field-hardened-receipt.json");

  const negative = loadJson<{ verdict: string }>("public/treasure/unity-field-crypto-negative.json");
  const walletProfound = loadJson<{ l1: { txHash: string | null; explorer: string | null } }>(
    "public/treasure/surprise/wallet-profound.json",
  );

  const seal =
    hardened?.unity.seal ??
    unityFieldReceiptSeal({ x: 1, v: 0, u: 0 });

  return {
    kind: UNITY_SURPRISE_KIND,
    version: UNITY_SURPRISE_VERSION,
    updatedAt: now,
    title: "The continuity surprise",
    revelation:
      "You asked for a break. What arrived was proof that nothing broke — unity math, hardened on Etherscan, secp256k1 still signs.",
    equation: UNITY_FIELD_EQUATION,
    twist:
      "The profound move is negative space: C = 1 = x holds, and 1·G still equals G. The chain did not shatter; it answered.",
    seals: {
      unity: seal,
      bundle: hardened?.bundle.hash ?? "unknown",
      negativeVerdict: negative?.verdict ?? "NEGATIVE",
    },
    l1: {
      unityReceipt: hardened?.l1.txHash ?? null,
      unityBlock: hardened?.l1.blockNumber ?? null,
      walletSurprise: walletProfound?.l1.txHash ?? null,
      explorerUnity: hardened?.l1.explorer ?? null,
      explorerWallet: walletProfound?.l1.explorer ?? null,
    },
    verify: {
      negativeLab: "npm run unity:crypto-negative",
      hardened: "npm run unity:field:harden -- --apply",
      unityVerify: hardened?.l1.txHash
        ? `npm run unity:field:verify -- --tx ${hardened.l1.txHash}`
        : "npm run unity:field:verify",
      opens: UNITY_SURPRISE_HTML,
    },
    honesty: {
      notABreak: true,
      surpriseIsContinuity: true,
      note: "Interactive reveal only. No mint, no puzzle solved, no 137 ETH — continuity as the gift.",
    },
  };
}

export function unitySurpriseTraceLines(s: UnityContinuitySurprise): string[] {
  return [
    "UNITY CONTINUITY SURPRISE",
    "═".repeat(60),
    s.title.toUpperCase(),
    "",
    s.revelation,
    "",
    s.twist,
    "",
    `unity seal  · ${s.seals.unity}`,
    `bundle      · ${s.seals.bundle}`,
    `crypto lab  · ${s.seals.negativeVerdict}`,
    "",
    s.l1.explorerUnity ? `etherscan unity · ${s.l1.explorerUnity}` : "",
    s.l1.explorerWallet ? `etherscan wallet · ${s.l1.explorerWallet}` : "",
    "",
    `open · ${s.verify.opens}`,
    "",
    s.honesty.note,
  ].filter(Boolean);
}
