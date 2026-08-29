#!/usr/bin/env node
/**
 * Wormhole event-horizon dry-run — own-wallet leftovers only.
 * Writes public/treasure/wormhole-event-horizon.json
 *
 * Harvest never includes stranger VAAs. Public sample is inventory_only aggregates.
 */
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  ETHEREUM_RPC_DEFAULT,
  REDEEM_GAS_UNITS,
  WORMHOLESCAN_API_DEFAULT,
  buildHorizonStatus,
  isLiveRedeemEnabled,
  ownQueryAddresses,
  redeemCostWei,
  serializeHorizonStatus,
} from "../src/lib/wormholeEventHorizon.ts";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const OUT = join(ROOT, "public/treasure/wormhole-event-horizon.json");

const UA = "aetherion-wormhole-horizon/1.0";

async function fetchJson(url, { timeoutMs = 25_000 } = {}) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: { accept: "application/json", "user-agent": UA },
    });
    const text = await res.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = { raw: text.slice(0, 200) };
    }
    return { ok: res.ok, status: res.status, json };
  } finally {
    clearTimeout(t);
  }
}

async function fetchLiveWeiPerGas(rpc = process.env.ETHEREUM_RPC ?? ETHEREUM_RPC_DEFAULT) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 20_000);
  try {
    const res = await fetch(rpc, {
      method: "POST",
      signal: ctrl.signal,
      headers: { "content-type": "application/json", "user-agent": UA },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "eth_getBlockByNumber",
        params: ["latest", false],
      }),
    });
    if (!res.ok) return { weiPerGas: 50_000_000n, source: "fallback", error: `rpc_http_${res.status}` };
    const json = await res.json();
    const hex = json?.result?.baseFeePerGas;
    if (typeof hex !== "string") return { weiPerGas: 50_000_000n, source: "fallback", error: "no_base_fee" };
    const weiPerGas = BigInt(hex);
    if (weiPerGas <= 0n) return { weiPerGas: 50_000_000n, source: "fallback", error: "zero_base_fee" };
    return { weiPerGas, source: "live" };
  } catch (err) {
    return { weiPerGas: 50_000_000n, source: "fallback", error: String(err?.message ?? err) };
  } finally {
    clearTimeout(t);
  }
}

function unwrapOps(json) {
  if (!json) return [];
  if (Array.isArray(json)) return json;
  if (Array.isArray(json.operations)) return json.operations;
  if (Array.isArray(json.data)) return json.data;
  return [];
}

async function main() {
  const apiBase = (process.env.WORMHOLESCAN_API ?? WORMHOLESCAN_API_DEFAULT).replace(/\/$/, "");
  const addresses = ownQueryAddresses();
  const live = isLiveRedeemEnabled();
  const extraBlockers = [];

  const gas = await fetchLiveWeiPerGas();
  if (gas.error) extraBlockers.push(`gas:${gas.error}`);
  const cost = redeemCostWei(gas.weiPerGas);

  let apiOk = true;
  let apiError;
  const ownOps = [];
  const seen = new Set();

  for (const address of addresses) {
    const url = `${apiBase}/api/v1/operations?address=${encodeURIComponent(address)}&pageSize=50`;
    const { ok, status, json } = await fetchJson(url);
    if (!ok) {
      apiOk = false;
      apiError = `operations ${address} HTTP ${status}`;
      break;
    }
    for (const op of unwrapOps(json)) {
      const id = String(op?.id ?? "");
      if (id && seen.has(id)) continue;
      if (id) seen.add(id);
      ownOps.push(op);
    }
  }

  let publicOps = [];
  if (apiOk) {
    const pub = await fetchJson(`${apiBase}/api/v1/operations?pageSize=50`);
    if (pub.ok) publicOps = unwrapOps(pub.json);
    else extraBlockers.push(`public_sample_http_${pub.status}`);
  }

  let governorEnqueuedCount = 0;
  const gov = await fetchJson(`${apiBase}/api/v1/governor/available`);
  if (gov.ok) {
    const rows = Array.isArray(gov.json) ? gov.json : gov.json?.data ?? [];
    governorEnqueuedCount = Array.isArray(rows) ? rows.length : 0;
  }

  const status = buildHorizonStatus({
    mode: live ? "live" : "dry-run",
    ownOps,
    publicOps,
    governorEnqueuedCount,
    redeemCostWei: cost,
    l1WeiPerGas: gas.weiPerGas,
    gasSource: gas.source,
    apiOk,
    apiError,
    queriedAddresses: addresses,
    live,
    extraBlockers,
    updatedAt: new Date().toISOString(),
  });

  writeFileSync(OUT, serializeHorizonStatus(status));

  const gwei = Number(gas.weiPerGas) / 1e9;
  const costEth = Number(cost) / 1e18;

  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  WORMHOLE EVENT HORIZON — own leftover only                  ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log("");
  console.log(`Mode:              ${status.mode}`);
  console.log(`Scan API:          ${apiOk ? "ok" : `FAIL-CLOSED ${apiError ?? ""}`}`);
  console.log(`L1 wei/gas:        ${gas.weiPerGas} (~${gwei.toFixed(6)} gwei, ${gas.source})`);
  console.log(`Redeem cost:       ${cost} wei (~${costEth.toFixed(8)} ETH) @ ${REDEEM_GAS_UNITS} gas`);
  console.log(`Own ops:           ${ownOps.length}`);
  console.log(`Own unredeemed:    ${status.honesty.ownUnredeemedFound ? status.ownUnredeemed.length : 0}`);
  console.log(`Own harvestable:   ${status.honesty.ownHarvestableFound ? status.ownHarvestable.length : 0}`);
  console.log(
    `Attractor sample:  ${status.attractorMap.sampledOperations} ops / ${status.attractorMap.unredeemedCount} unredeemed / ${status.attractorMap.horizonTailCount} on tail (inventory_only)`,
  );
  console.log(`Sequence gaps:     ${status.sequenceGaps.length}`);
  console.log("");
  console.log(status.note);
  console.log(status.honesty.note);
  console.log("");
  console.log(`Wrote ${OUT}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
