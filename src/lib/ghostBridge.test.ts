import { describe, expect, it } from "vitest";
import {
  GHOST_TAX_DENOM,
  GHOST_TAX_PPM,
  GHOST_TAX_RATE,
  computeGhostTax,
  lockCommitmentHash,
  simulateGhostBridgeLock,
} from "./ghostBridge";

describe("ghostBridge", () => {
  it("applies 0.3058% ghost tax via integer ppm math", () => {
    const amount = 1_000_000_000_000_000_000n; // 1 ETH
    const { tax, net } = computeGhostTax(amount);
    expect(GHOST_TAX_RATE).toBe(0.003058);
    expect(GHOST_TAX_PPM).toBe(3058n);
    expect(GHOST_TAX_DENOM).toBe(1_000_000n);
    expect(tax).toBe((amount * 3058n) / 1_000_000n);
    expect(net).toBe(amount - tax);
    // 1 ETH * 0.3058% = 0.003058 ETH
    expect(tax).toBe(3_058_000_000_000_000n);
  });

  it("zero amount yields zero tax", () => {
    const r = computeGhostTax(0n);
    expect(r.tax).toBe(0n);
    expect(r.net).toBe(0n);
  });

  it("lock commitment hash is deterministic", () => {
    const a = lockCommitmentHash({ amountWei: 1000n, recipient: "0xAbCd", nonce: 1 });
    const b = lockCommitmentHash({ amountWei: 1000n, recipient: "0xAbCd", nonce: 1 });
    expect(a).toBe(b);
    expect(a.startsWith("0x")).toBe(true);
  });

  it("simulator labels dry-run and deducts ghost tax", () => {
    const lock = simulateGhostBridgeLock({
      amountWei: 10_000_000_000_000_000n,
      recipient: "0x576519fA526c235f992a755b647A971646fA01Bd",
    });
    expect(lock.simulated).toBe(true);
    expect(lock.taxLabel).toBe("0.3058%");
    expect(lock.netWei).toBe(lock.grossWei - lock.taxWei);
    expect(lock.note).toMatch(/Simulator only/i);
  });
});
