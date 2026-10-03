// atex-payment — claim a tier upgrade by submitting a confirmed ATEX (BRC-20)
// transfer transaction on Bitcoin.
//
// POST /atex-payment  { txid, tier }
//   - txid: 64-hex Bitcoin txid of the BRC-20 transfer reveal
//   - tier: "acolyte" | "oracle_pro"
// Verifies via mempool.space:
//   • tx exists and is confirmed (>= 1 confirmation)
//   • tx contains an ordinal inscription envelope whose JSON is
//     {"p":"brc-20","op":"transfer","tick":"ATEX","amt":"<n>"}
//   • amt >= required ATEX for the tier (18 decimals, BigInt compare)
//   • one of the tx outputs pays ATEX_TREASURY_BTC
//   • (chain_id=0, txid) has not already been claimed  [DB unique constraint]
// On success inserts a tier_payments row (chain_id=0 = Bitcoin) and applies
// the upgrade via apply_tier_payment().
//
// Pricing is operator-set — no ATEX market exists yet:
//   acolyte = 6 ATEX, oracle_pro = 50 ATEX  (30-day periods each)

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const TICK = "ATEX";
const DECIMALS = 18;
// chain_id sentinel for Bitcoin in tier_payments (EVM chains use their real ids).
const BITCOIN_CHAIN_ID = 0;

// Operator-set prices, whole ATEX per 30-day period. Mirrors src/lib/atex.ts.
const PRICES: Record<string, string> = {
  acolyte: "6",
  oracle_pro: "50",
};

function treasury(): string {
  const t = Deno.env.get("ATEX_TREASURY_BTC") ??
    "bc1ptcu60aumtle04h5lhpsxvap9cxnx03qrxae9gdmu6yevyj295jkqhrq022";
  return t.trim();
}

function mempoolBase(): string {
  return (Deno.env.get("MEMPOOL_BASE") ?? "https://mempool.space/api").replace(/\/$/, "");
}

/** Parse a BRC-20 decimal amount string into base units (BigInt). */
function toBaseUnits(amt: string): bigint {
  if (!/^\d+(\.\d+)?$/.test(amt)) throw new Error("malformed amt");
  const [i, f = ""] = amt.split(".");
  if (f.length > DECIMALS) throw new Error("amt exceeds token decimals");
  const frac = (f + "0".repeat(DECIMALS)).slice(0, DECIMALS);
  return BigInt(i === "" ? "0" : i) * 10n ** BigInt(DECIMALS) + BigInt(frac === "" ? "0" : frac);
}

function hexToBytes(h: string): Uint8Array {
  const b = new Uint8Array(h.length / 2);
  for (let i = 0; i < b.length; i++) b[i] = parseInt(h.slice(i * 2, i * 2 + 2), 16);
  return b;
}

type El = { small: number } | { data: Uint8Array };

/**
 * Scan a witness stack for ordinal "ord" inscription envelopes
 * (OP_FALSE OP_IF <push "ord"> ... OP_ENDIF) and return the body bytes of
 * each: the data push immediately following a tag-0 (empty) element.
 */
function inscriptionBodies(witness: string[]): Uint8Array[] {
  const bodies: Uint8Array[] = [];
  const td = new TextDecoder();
  for (const itemHex of witness) {
    if (!itemHex || itemHex.length % 2 !== 0) continue;
    let s: Uint8Array;
    try { s = hexToBytes(itemHex); } catch { continue; }
    for (let i = 0; i + 1 < s.length; i++) {
      if (s[i] !== 0x00 || s[i + 1] !== 0x63) continue; // OP_FALSE OP_IF
      let j = i + 2;
      const els: El[] = [];
      let ok = true;
      while (j < s.length) {
        const op = s[j];
        if (op === 0x68) break; // OP_ENDIF
        if (op === 0x00) { els.push({ small: 0 }); j++; continue; }
        if (op >= 0x51 && op <= 0x60) { els.push({ small: op - 0x50 }); j++; continue; }
        let len: number;
        if (op <= 0x4b) { len = op; j += 1; }
        else if (op === 0x4c) { len = s[j + 1]; j += 2; }
        else if (op === 0x4d) { len = s[j + 1] | (s[j + 2] << 8); j += 3; }
        else { ok = false; break; }
        if (j + len > s.length) { ok = false; break; }
        els.push({ data: s.slice(j, j + len) });
        j += len;
      }
      if (!ok || els.length === 0) continue;
      const first = els[0];
      if (!("data" in first) || td.decode(first.data) !== "ord") continue;
      for (let k = 1; k < els.length; k++) {
        const prev = els[k - 1], cur = els[k];
        const prevEmpty = ("small" in prev && prev.small === 0) ||
          ("data" in prev && prev.data.length === 0);
        if (prevEmpty && "data" in cur && cur.data.length > 0) bodies.push(cur.data);
      }
    }
  }
  return bodies;
}

/** Find a BRC-20 transfer inscription for ATEX in the tx; return its amt string. */
function findAtexTransfer(tx: unknown): string | null {
  const t = tx as { vin?: Array<{ witness?: string[] }> };
  const td = new TextDecoder();
  for (const vin of t.vin ?? []) {
    for (const body of inscriptionBodies(vin.witness ?? [])) {
      let doc: unknown;
      try { doc = JSON.parse(td.decode(body)); } catch { continue; }
      const d = doc as Record<string, unknown>;
      if (
        d && d.p === "brc-20" && d.op === "transfer" &&
        typeof d.tick === "string" && d.tick.toUpperCase() === TICK &&
        typeof d.amt === "string"
      ) {
        return d.amt;
      }
    }
  }
  return null;
}

function json(body: unknown, status: number) {
  return new Response(JSON.stringify(body), {
    status, headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const auth = req.headers.get("Authorization") ?? "";
    const token = auth.replace(/^Bearer\s+/i, "");
    if (!token) return json({ error: "Not authenticated" }, 401);

    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
    const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const TREASURY = treasury();

    const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: ud, error: ue } = await userClient.auth.getUser();
    if (ue || !ud.user) return json({ error: "Auth failed" }, 401);
    const user = ud.user;

    const body = await req.json().catch(() => ({})) as { txid?: string; tier?: string };
    const txid = (body.txid ?? "").toLowerCase().trim();
    const tier = body.tier ?? "";
    if (!/^[0-9a-f]{64}$/.test(txid)) return json({ error: "Invalid Bitcoin txid" }, 400);
    if (!PRICES[tier]) return json({ error: `Invalid tier "${tier}"` }, 400);
    const requiredBase = toBaseUnits(PRICES[tier]);

    const admin = createClient(SUPABASE_URL, SERVICE_ROLE);

    // Reject duplicate claims early (also enforced by UNIQUE(chain_id, tx_hash)).
    const { data: existing } = await admin
      .from("tier_payments")
      .select("id, user_id")
      .eq("chain_id", BITCOIN_CHAIN_ID)
      .eq("tx_hash", txid)
      .maybeSingle();
    if (existing) {
      return json({ error: "This transaction has already been claimed.", code: "DUPLICATE" }, 409);
    }

    // Fetch the transaction from mempool.space (includes witness + addresses).
    const mr = await fetch(`${mempoolBase()}/tx/${txid}`);
    if (mr.status === 404) return json({ error: "Transaction not found. Wait for it to propagate, then retry." }, 400);
    if (!mr.ok) return json({ error: `Bitcoin lookup failed (HTTP ${mr.status}). Try again.` }, 502);
    const tx = await mr.json() as {
      status?: { confirmed?: boolean; block_height?: number };
      vin?: Array<{ witness?: string[]; prevout?: { scriptpubkey_address?: string } }>;
      vout?: Array<{ scriptpubkey_address?: string; value?: number }>;
    };
    if (!tx?.status?.confirmed) {
      return json({ error: "Transaction is not confirmed yet. Wait for 1 confirmation, then retry.", code: "UNCONFIRMED" }, 400);
    }

    // 1) The tx must carry a BRC-20 transfer inscription for ATEX...
    const amtStr = findAtexTransfer(tx);
    if (amtStr === null) {
      return json({ error: "No ATEX (BRC-20) transfer inscription found in this transaction." }, 400);
    }
    let paidBase: bigint;
    try { paidBase = toBaseUnits(amtStr); }
    catch { return json({ error: "Transfer inscription has a malformed amount." }, 400); }
    if (paidBase < requiredBase) {
      return json({
        error: `Underpaid: transfer moves ${amtStr} ATEX, requires ${PRICES[tier]} ATEX.`,
        sent: amtStr, required: PRICES[tier],
      }, 400);
    }

    // 2) ...and one of its outputs must pay the ATEX treasury.
    const paysTreasury = (tx.vout ?? []).some((v) => v.scriptpubkey_address === TREASURY);
    if (!paysTreasury) {
      return json({ error: "Transaction does not pay the ATEX treasury address." }, 400);
    }

    const fromAddr = tx.vin?.[0]?.prevout?.scriptpubkey_address ?? "unknown";
    const periodEnd = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    const paidWhole = Number(paidBase) / 10 ** DECIMALS;

    const { error: insErr } = await admin.from("tier_payments").insert({
      user_id: user.id,
      tier,
      chain_id: BITCOIN_CHAIN_ID,
      tx_hash: txid,
      from_address: fromAddr,
      to_address: TREASURY,
      amount_wei: paidBase.toString(), // base units (18dp) — exact, NUMERIC column
      amount_eth: paidWhole,           // whole ATEX
      required_eth: Number(PRICES[tier]),
      block_number: tx.status?.block_height ?? null,
      status: "verified",
      period_end: periodEnd,
    });
    if (insErr) {
      if ((insErr as { code?: string }).code === "23505") {
        return json({ error: "This transaction has already been claimed.", code: "DUPLICATE" }, 409);
      }
      console.error("atex-payment ledger insert:", insErr);
      return json({ error: "Ledger error" }, 500);
    }

    const { error: applyErr } = await admin.rpc("apply_tier_payment", {
      _user_id: user.id,
      _email: user.email ?? "",
      _tier: tier,
      _period_end: periodEnd,
    });
    if (applyErr) {
      console.error("atex-payment apply_tier_payment:", applyErr);
      return json({ error: "Subscription upgrade failed" }, 500);
    }

    return json({
      ok: true, tier, chain: "Bitcoin (ATEX BRC-20)",
      paid: amtStr, required: PRICES[tier], period_end: periodEnd,
    }, 200);
  } catch (e) {
    console.error("atex-payment error:", e);
    return json({ error: "An internal error occurred. Please try again." }, 500);
  }
});
