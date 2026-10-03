import { describe, it, expect } from "vitest";
import { merkleRoot, receiptLeaf, buildBridgeLedgerEvidence } from "./bridgeLedgerEvidence";
import { executeChronoloanDraw, type ChronoloanDrawReceipt } from "./chronoloanDraw";

function drawN(n: number, day = new Date("2030-01-01T00:00:00Z")) {
  let receipts: ChronoloanDrawReceipt[] = [];
  for (let i = 0; i < n; i++) {
    const res = executeChronoloanDraw(receipts, {
      mode: "micro",
      apply: true,
      now: new Date(day.getTime() + i),
    });
    if (!res.applied) break;
    receipts = res.status.receipts;
  }
  return receipts;
}

describe("bridgeLedgerEvidence", () => {
  it("merkle root is deterministic and pads odd layers", () => {
    const leaves = ["0x" + "11".repeat(32), "0x" + "22".repeat(32), "0x" + "33".repeat(32)] as `0x${string}`[];
    expect(merkleRoot(leaves)).toBe(merkleRoot([...leaves]));
    expect(merkleRoot(leaves)).not.toBe(merkleRoot(leaves.slice(0, 2)));
  });

  it("records 137 micro draws and binds evidence", () => {
    const receipts = drawN(140);
    expect(receipts.length).toBe(137);
    const ev = buildBridgeLedgerEvidence({
      receipts,
      utcDay: "2030-01-01",
      as: "chronoloan",
      destination: "0x0a8Fc6a8115f7f328D7272cC51bBD13FD138aEA5",
      excalHasCode: true,
      dailyCeilingEth: 1.001389,
    });
    expect(ev.drawCount).toBe(137);
    expect(ev.totalDrawnEth).toBeLessThanOrEqual(1.001389);
    expect(ev.merkleRoot).toMatch(/^0x[0-9a-f]{64}$/);
    expect(ev.leavesSample[0].leaf).toBe(receiptLeaf(receipts[0]));
    expect(ev.honesty.doesNotMint137Eth).toBe(true);
  });
});
