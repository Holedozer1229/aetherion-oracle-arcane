/**
 * Red Flash Harness — capture the fracture moment as a verifiable seal.
 *
 * The UI flash (#ff0022 · 750ms · 65% opacity) resolves to green (#22ffaa · NEGATIVE).
 * Harness binds that phase transition to unity + hardened bundle on L1.
 */

import { keccak256, stringToHex, type Hex } from "viem";
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

export const RED_FLASH_KIND = "red-flash-harness";
export const RED_FLASH_VERSION = "1.1.0";
export const RED_FLASH_ARTIFACT_PATH = "/treasure/surprise/red-flash-harness.json";
export const RED_FLASH_PREFIX = "AETHERION_RED_FLASH_HARNESS_v1";

/** Canonical UI flash — matches unity-continuity.html CSS/JS. */
export const RED_FLASH_COLOR = "#ff0022";
export const RED_FLASH_OPACITY = 0.65;
export const RED_FLASH_MS = 750;
export const RESOLVE_FLASH_COLOR = "#22ffaa";
export const RESOLVE_FLASH_MS = 300;

/** 255 wei — 0xFF red channel byte on L1 value lane. */
export const RED_FLASH_INSCRIPTION_WEI = 255n;

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../../..");

function loadJson<T>(rel: string): T | null {
  const p = join(ROOT, rel.replace(/^\//, ""));
  if (!existsSync(p)) return null;
  return JSON.parse(readFileSync(p, "utf8")) as T;
}

export type RedFlashPhase = "idle" | "fracture" | "resolve" | "harnessed";

export type RedFlashHarnessInput = {
  unitySeal: Hex;
  bundleHash: Hex;
  negativeVerdict?: string;
  redMs?: number;
  resolveMs?: number;
  redColor?: string;
  resolveColor?: string;
};

export function buildRedFlashHarnessPreimage(input: RedFlashHarnessInput): string {
  return [
    "red-flash-harness:v1",
    `color=${input.redColor ?? RED_FLASH_COLOR.replace("#", "")}`,
    `ms=${input.redMs ?? RED_FLASH_MS}`,
    `resolve=${(input.resolveColor ?? RESOLVE_FLASH_COLOR).replace("#", "")}`,
    `resolveMs=${input.resolveMs ?? RESOLVE_FLASH_MS}`,
    `unitySeal=${input.unitySeal.toLowerCase()}`,
    `bundle=${input.bundleHash.toLowerCase()}`,
    `verdict=${input.negativeVerdict ?? "NEGATIVE"}`,
  ].join("|");
}

export function redFlashHarnessSeal(input: RedFlashHarnessInput): Hex {
  return keccak256(stringToHex(buildRedFlashHarnessPreimage(input)));
}

export function redFlashHarnessCalldata(input: RedFlashHarnessInput & { seal: Hex }): string {
  return [
    RED_FLASH_PREFIX,
    `seal=${input.seal}`,
    `color=${RED_FLASH_COLOR.replace("#", "")}`,
    `ms=${RED_FLASH_MS}`,
    `verdict=NEGATIVE`,
    `resolve=22ffaa`,
  ].join("|");
}

export type RedFlashHarness = {
  kind: typeof RED_FLASH_KIND;
  version: typeof RED_FLASH_VERSION;
  updatedAt: string;
  phases: {
    fracture: { color: string; opacity: number; ms: number; label: string };
    resolve: { color: string; ms: number; label: string };
    outcome: string;
  };
  binding: {
    unitySeal: Hex;
    bundleHash: Hex;
    negativeVerdict: string;
  };
  harness: {
    preimage: string;
    seal: Hex;
    calldataPreview: string;
    inscriptionWei: string;
  };
  l1: {
    attempted: boolean;
    txHash: string | null;
    blockNumber: string | null;
    explorer: string | null;
    note: string;
  };
  verify: {
    command: string;
    recompute: string;
  };
  honesty: {
    flashIsSymbolic: true;
    notCryptoBreak: true;
    note: string;
  };
};

export function buildRedFlashHarness(now = new Date().toISOString()): RedFlashHarness {
  const hardened = loadJson<{
    unity: { seal: string };
    bundle: { hash: string };
  }>("public/treasure/unity-field-hardened-receipt.json");

  const negative = loadJson<{ verdict: string }>("public/treasure/unity-field-crypto-negative.json");

  const unitySeal = (hardened?.unity.seal ?? "0x0") as Hex;
  const bundleHash = (hardened?.bundle.hash ?? "0x0") as Hex;
  const verdict = negative?.verdict ?? "NEGATIVE";

  const binding = { unitySeal, bundleHash, negativeVerdict: verdict };
  const preimage = buildRedFlashHarnessPreimage(binding);
  const seal = redFlashHarnessSeal(binding);
  const calldataPreview = redFlashHarnessCalldata({ ...binding, seal });

  const existing = loadJson<{ l1?: RedFlashHarness["l1"] }>(
    "public/treasure/surprise/red-flash-harness.json",
  );

  return {
    kind: RED_FLASH_KIND,
    version: RED_FLASH_VERSION,
    updatedAt: now,
    phases: {
      fracture: {
        color: RED_FLASH_COLOR,
        opacity: RED_FLASH_OPACITY,
        ms: RED_FLASH_MS,
        label: "Fracturing… — attempted break pulse",
      },
      resolve: {
        color: RESOLVE_FLASH_COLOR,
        ms: RESOLVE_FLASH_MS,
        label: "Continuity holds — NEGATIVE lab",
      },
      outcome: "Energy captured; crypto intact",
    },
    binding,
    harness: {
      preimage,
      seal,
      calldataPreview,
      inscriptionWei: RED_FLASH_INSCRIPTION_WEI.toString(),
    },
    l1: existing?.l1?.txHash
      ? existing.l1
      : {
          attempted: false,
          txHash: null,
          blockNumber: null,
          explorer: null,
          note: "npm run surprise:red-flash -- --apply to inscribe 255 wei on L1",
        },
    verify: {
      command: "npm run surprise:red-flash -- --verify",
      recompute: "redFlashHarnessSeal(binding) === harness.seal",
    },
    honesty: {
      flashIsSymbolic: true,
      notCryptoBreak: true,
      note: "Red flash is UI metaphor harnessed to a seal — not a hash collision or key break.",
    },
  };
}

export function redFlashHarnessTraceLines(h: RedFlashHarness): string[] {
  return [
    "RED FLASH HARNESS",
    "═".repeat(60),
    `fracture · ${h.phases.fracture.color} · ${h.phases.fracture.ms}ms`,
    `resolve  · ${h.phases.resolve.color} · ${h.phases.resolve.ms}ms`,
    `verdict  · ${h.binding.negativeVerdict}`,
    "",
    `harness seal · ${h.harness.seal}`,
    `unity bind   · ${h.binding.unitySeal.slice(0, 18)}…`,
    `bundle bind  · ${h.binding.bundleHash.slice(0, 18)}…`,
    "",
    h.l1.txHash ? `L1 tx · ${h.l1.explorer}` : h.l1.note,
    "",
    h.honesty.note,
  ];
}

/** Browser-safe preimage builder (mirrors server for client verify). */
export function redFlashHarnessPreimageForBrowser(input: {
  unitySeal: string;
  bundleHash: string;
  negativeVerdict?: string;
}): string {
  return buildRedFlashHarnessPreimage({
    unitySeal: input.unitySeal as Hex,
    bundleHash: input.bundleHash as Hex,
    negativeVerdict: input.negativeVerdict ?? "NEGATIVE",
  });
}
