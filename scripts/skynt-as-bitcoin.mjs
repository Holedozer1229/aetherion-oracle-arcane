#!/usr/bin/env node
/**
 * Re-encode SKYNT ledger as Bitcoin addresses and probe mempool.space.
 * Curiosity only. Does not spend. Does not mint 137 BTC.
 */
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  SKYNT_AS_BITCOIN_PATH,
  buildSkyntAsBitcoin,
  serializeSkyntAsBitcoin,
} from "../src/lib/skyntAsBitcoin.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public", SKYNT_AS_BITCOIN_PATH.replace(/^\//, ""));

async function probe(addr) {
  const url = `https://mempool.space/api/address/${addr}`;
  const res = await fetch(url, { headers: { "user-agent": "aetherion-skynt-btc/1" } });
  if (!res.ok) return { sats: 0, tx: 0, ok: false };
  const json = await res.json();
  const chain = json.chain_stats ?? {};
  const mem = json.mempool_stats ?? {};
  const funded = Number(chain.funded_txo_sum ?? 0) + Number(mem.funded_txo_sum ?? 0);
  const spent = Number(chain.spent_txo_sum ?? 0) + Number(mem.spent_txo_sum ?? 0);
  return { sats: funded - spent, tx: Number(chain.tx_count ?? 0), ok: true };
}

async function main() {
  const view = buildSkyntAsBitcoin();
  try {
    const [p2pkh, p2wpkh] = await Promise.all([
      probe(view.bitcoin.p2pkh),
      probe(view.bitcoin.p2wpkh),
    ]);
    view.probe = {
      source: "mempool.space",
      p2pkhSats: p2pkh.sats,
      p2wpkhSats: p2wpkh.sats,
      p2pkhTxCount: p2pkh.tx,
      p2wpkhTxCount: p2wpkh.tx,
    };
  } catch {
    /* probe optional */
  }
  writeFileSync(OUT, serializeSkyntAsBitcoin(view));
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  SKYNT LEDGER → BASE58 / BITCOIN  ·  CURIOSITY               ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log(`Ledger:     ${view.skyntLedger}`);
  console.log(`hash160:    ${view.hash160Hex}`);
  console.log(`raw b58:    ${view.rawBase58}`);
  console.log(`P2PKH:      ${view.bitcoin.p2pkh}`);
  console.log(`P2WPKH:     ${view.bitcoin.p2wpkh}`);
  if (view.probe) {
    console.log(`Probe P2PKH:  ${view.probe.p2pkhSats} sats · ${view.probe.p2pkhTxCount} txs`);
    console.log(`Probe P2WPKH: ${view.probe.p2wpkhSats} sats · ${view.probe.p2wpkhTxCount} txs`);
  }
  console.log(view.honesty.note);
  console.log(`Wrote ${OUT}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
