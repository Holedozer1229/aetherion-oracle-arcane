/**
 * GhostBridge — live lock simulator with 0.3058% ghost tax.
 * Dry-run only: no L1 broadcast, no fake bridge settlement.
 */

import { keccak256, stringToHex, type Hex } from "viem";

/** 0.3058% expressed as parts-per-million for integer math. */
export const GHOST_TAX_PPM = 3058n;
export const GHOST_TAX_DENOM = 1_000_000n;
export const GHOST_TAX_RATE = 0.003058;
export const GHOST_TAX_LABEL = "0.3058%";

export type GhostBridgePhase = "idle" | "locking" | "taxed" | "committed" | "simulated";

export type GhostBridgeLock = {
  grossWei: bigint;
  taxWei: bigint;
  netWei: bigint;
  taxRate: number;
  taxLabel: string;
  recipient: string;
  lockCommitment: Hex;
  bridgeStateRoot: Hex;
  phase: GhostBridgePhase;
  simulated: true;
  note: string;
};

/** Integer ghost tax — floor toward zero so caps stay honest. */
export function computeGhostTax(amountWei: bigint): {
  gross: bigint;
  tax: bigint;
  net: bigint;
  rate: number;
} {
  if (amountWei < 0n) throw new Error("amount must be non-negative");
  const tax = (amountWei * GHOST_TAX_PPM) / GHOST_TAX_DENOM;
  const net = amountWei - tax;
  return { gross: amountWei, tax, net, rate: GHOST_TAX_RATE };
}

export function lockCommitmentHash(input: {
  amountWei: bigint;
  recipient: string;
  nonce?: number | string;
}): Hex {
  const payload = [
    "ghost-bridge-lock-v1",
    input.amountWei.toString(),
    input.recipient.toLowerCase(),
    String(input.nonce ?? 0),
    GHOST_TAX_PPM.toString(),
  ].join("|");
  return keccak256(stringToHex(payload));
}

export function bridgeStateRoot(input: {
  lockCommitment: Hex;
  netWei: bigint;
  taxWei: bigint;
}): Hex {
  const payload = `ghost-bridge-state-v1|${input.lockCommitment}|${input.netWei}|${input.taxWei}`;
  return keccak256(stringToHex(payload));
}

/** Parse human ETH string to wei — returns null on invalid input. */
export function parseEthToWei(eth: string): bigint | null {
  const trimmed = eth.trim();
  if (!trimmed || !/^\d+(\.\d{0,18})?$/.test(trimmed)) return null;
  const [whole, frac = ""] = trimmed.split(".");
  const fracPadded = frac.padEnd(18, "0").slice(0, 18);
  try {
    return BigInt(whole) * 10n ** 18n + BigInt(fracPadded || "0");
  } catch {
    return null;
  }
}

export function formatWeiToEth(wei: bigint, maxDecimals = 8): string {
  const negative = wei < 0n;
  const abs = negative ? -wei : wei;
  const whole = abs / 10n ** 18n;
  const frac = abs % 10n ** 18n;
  let fracStr = frac.toString().padStart(18, "0");
  if (maxDecimals < 18) fracStr = fracStr.slice(0, maxDecimals).replace(/0+$/, "");
  else fracStr = fracStr.replace(/0+$/, "");
  const body = fracStr ? `${whole}.${fracStr}` : whole.toString();
  return negative ? `-${body}` : body;
}

/** Simulate a GhostBridge lock — labeled simulator, no chain broadcast. */
export function simulateGhostBridgeLock(input: {
  amountWei: bigint;
  recipient: string;
  nonce?: number | string;
}): GhostBridgeLock {
  const { gross, tax, net, rate } = computeGhostTax(input.amountWei);
  const lockCommitment = lockCommitmentHash({
    amountWei: gross,
    recipient: input.recipient,
    nonce: input.nonce,
  });
  const stateRoot = bridgeStateRoot({ lockCommitment, netWei: net, taxWei: tax });
  return {
    grossWei: gross,
    taxWei: tax,
    netWei: net,
    taxRate: rate,
    taxLabel: GHOST_TAX_LABEL,
    recipient: input.recipient,
    lockCommitment,
    bridgeStateRoot: stateRoot,
    phase: gross > 0n ? "simulated" : "idle",
    simulated: true,
    note: "Simulator only — ghost tax deducted locally. No L1 lock tx broadcast.",
  };
}
