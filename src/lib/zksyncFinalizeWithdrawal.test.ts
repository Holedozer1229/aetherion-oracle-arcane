import { describe, expect, it } from "vitest";
import {
  assembleFinalizeParams,
  encodeFinalizeEthWithdrawal,
  encodeFinalizeWithdrawalShared,
  finalizeReady,
  parseProverFilename,
  proverBatchInRetentionWindow,
  ZKSYNC_L1_DIAMOND,
  ZKSYNC_ERA_CHAIN_ID,
} from "./zksyncFinalizeWithdrawal";

describe("zksyncFinalizeWithdrawal", () => {
  it("parses prover Content-Disposition filename for batch number", () => {
    const parsed = parseProverFilename('attachment; filename="witness_inputs_516454.cbor"');
    expect(parsed.batch).toBe(516454);
    expect(parsed.filename).toBe("witness_inputs_516454.cbor");
  });

  it("treats batches older than ~30 days as expired prover inputs", () => {
    expect(proverBatchInRetentionWindow(516454, 516454)).toBe(true);
    expect(proverBatchInRetentionWindow(1, 516454)).toBe(false);
  });

  it("encodes finalizeEthWithdrawal calldata", () => {
    const params = assembleFinalizeParams({
      logProof: {
        proof: ["0x1111111111111111111111111111111111111111111111111111111111111111"],
        id: 3,
        root: "0x2222222222222222222222222222222222222222222222222222222222222222",
        batchNumber: 21710,
      },
      l2TxNumberInBatch: 12,
      message: "0xabcdef",
    });
    const data = encodeFinalizeEthWithdrawal(params);
    expect(data.startsWith("0x")).toBe(true);
    expect(encodeFinalizeWithdrawalShared(params, ZKSYNC_ERA_CHAIN_ID).startsWith("0x")).toBe(true);
    expect(ZKSYNC_L1_DIAMOND).toMatch(/^0x3240/);
  });

  it("is not ready without an L2 withdraw tx", () => {
    expect(finalizeReady({ hasL2Tx: false, logProof: null, prover: null }).ready).toBe(false);
  });

  it("is ready when merkle proof and prover batch exist", () => {
    const ready = finalizeReady({
      hasL2Tx: true,
      logProof: {
        proof: ["0x11"],
        id: 0,
        root: "0x22",
        batchNumber: 10,
      },
      prover: {
        latestBatch: 10,
        requestedBatch: 10,
        available: true,
        retentionDays: 30,
        detail: "ok",
      },
    });
    expect(ready.ready).toBe(true);
  });
});
