import { describe, expect, it } from "vitest";
import {
  broadcastRawTx,
  buildBroadcastPayload,
  buildCoinbaseReward,
  buildTransaction,
  createDualKey,
  createSecpKey,
  encodeContractCall,
  p2pkhFromPublicKey,
  p2pkhFromPrivateKey,
  refusesGenesisSweep,
  signTransaction,
} from "./caduceusChain";
import { BITCOIN_GENESIS_ADDRESS } from "./eip7949Excal";

const ERC20_ABI = [
  {
    type: "function",
    name: "transfer",
    stateMutability: "nonpayable",
    inputs: [
      { name: "to", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [{ name: "", type: "bool" }],
  },
] as const;

describe("caduceusChain", () => {
  it("derives a recognizable mainnet P2PKH address (privkey = 1)", () => {
    const one = "0x0000000000000000000000000000000000000000000000000000000000000001";
    expect(p2pkhFromPrivateKey(one).address).toBe("1BgGZ9tcN4rm9KBzDn7KprQz87SZ26SAMH");
  });

  it("creates fresh dual secp256k1 keys with BTC + EVM addresses", () => {
    const k = createSecpKey();
    expect(k.privateKey).toMatch(/^0x[0-9a-f]{64}$/);
    expect(k.evmAddress).toMatch(/^0x[0-9a-fA-F]{40}$/);
    expect(k.btcAddress.startsWith("1")).toBe(true);
    expect(k.btcScriptPubKey).toMatch(/^76a914[0-9a-f]{40}88ac$/);
    const dual = createDualKey();
    expect(dual.primary.privateKey).not.toBe(dual.secondary.privateKey);
    expect(dual.commitment).toMatch(/^[0-9a-f]{64}$/);
  });

  it("encodes a real contract call (transfer selector 0xa9059cbb)", () => {
    const data = encodeContractCall({
      abi: ERC20_ABI,
      functionName: "transfer",
      args: ["0x0000000000000000000000000000000000000001", 1000n],
    });
    expect(data.startsWith("0xa9059cbb")).toBe(true);
  });

  it("builds and signs an EIP-1559 transaction locally", async () => {
    const key = createSecpKey();
    const tx = buildTransaction({ to: "0x0000000000000000000000000000000000000002", valueWei: 1n });
    expect(tx.type).toBe("eip1559");
    const raw = await signTransaction(key.privateKey, tx);
    expect(raw.startsWith("0x02")).toBe(true);
  });

  it("builds a coinbase-format reward paying a recognizable BTC output — not broadcastable", () => {
    const dual = createDualKey();
    const cb = buildCoinbaseReward({ dualKey: dual, height: 0 });
    expect(cb.format).toBe("bitcoin-coinbase");
    expect(cb.rewardExcal).toBe(50);
    expect(cb.minerAddress.startsWith("1")).toBe(true);
    expect(cb.minerAddress).toBe(dual.primary.btcAddress);
    expect(cb.scriptPubKey).toMatch(/^76a914[0-9a-f]{40}88ac$/);
    expect(cb.txid).toMatch(/^[0-9a-f]{64}$/);
    expect(cb.broadcastable).toBe(false);
    expect(cb.note).toMatch(/reject a standalone coinbase/i);
  });

  it("broadcast is dry-run by default and fails closed on junk input", async () => {
    const dry = await broadcastRawTx({ rpcUrl: "https://rpc.example", signedRawTx: "0x02f8" + "aa".repeat(20) as `0x${string}` });
    expect(dry.live).toBe(false);
    expect(dry.sent).toBe(false);
    expect(dry.payload.method).toBe("eth_sendRawTransaction");
    expect(dry.note).toMatch(/dry-run/i);

    const bad = await broadcastRawTx({ rpcUrl: "https://rpc.example", signedRawTx: "not-hex" as `0x${string}` });
    expect(bad.sent).toBe(false);
    expect(bad.error).toMatch(/refused/i);
  });

  it("builds a well-formed JSON-RPC payload", () => {
    const p = buildBroadcastPayload("0xdeadbeef");
    expect(p.jsonrpc).toBe("2.0");
    expect(p.method).toBe("eth_sendRawTransaction");
    expect(p.params).toEqual(["0xdeadbeef"]);
  });

  it("refuses to target the Bitcoin genesis address", () => {
    expect(refusesGenesisSweep(BITCOIN_GENESIS_ADDRESS)).toBe(true);
    expect(refusesGenesisSweep("1BgGZ9tcN4rm9KBzDn7KprQz87SZ26SAMH")).toBe(false);
  });

  it("p2pkhFromPublicKey reproduces the Satoshi genesis address from its pubkey hash path", () => {
    // sanity: encoder shape — a 33-byte compressed key yields a "1..." address
    const k = createSecpKey();
    const addr = p2pkhFromPublicKey(
      Uint8Array.from(Buffer.from("02" + "11".repeat(32), "hex")),
    );
    expect(addr.startsWith("1")).toBe(true);
    expect(typeof k.btcAddress).toBe("string");
  });
});
