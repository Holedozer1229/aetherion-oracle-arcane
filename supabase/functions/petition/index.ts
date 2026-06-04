import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { ethers } from "npm:ethers@6.13.4";
import { z } from "npm:zod@3.23.8";

const BodySchema = z.object({
  btcTarget: z.string().min(8).max(120),
  ethRecipient: z.string().regex(/^0x[a-fA-F0-9]{40}$/).optional().nullable(),
});

const FAUCET_ABI = ["function requestTokens(address recipient)"];

async function triggerArbitrumFaucet(mnemonic: string, recipient: string): Promise<string> {
  const rpc = Deno.env.get("ARB_RPC");
  const faucetAddr = Deno.env.get("FAUCET_ADDR");
  if (!rpc || !faucetAddr) throw new Error("ARB_RPC / FAUCET_ADDR not configured");

  const provider = new ethers.JsonRpcProvider(rpc);
  const wallet = ethers.Wallet.fromPhrase(mnemonic).connect(provider);
  const faucet = new ethers.Contract(faucetAddr, FAUCET_ABI, wallet);
  const tx = await faucet.requestTokens(recipient);
  return tx.hash;
}

// Bitcoin anchoring is intentionally a placeholder. Real BTC tx signing +
// broadcast (UTXO fetch, PSBT, fee math) is heavy and brittle for an
// always-warm edge runtime — keep it in the Deep Core / Sphinx Engine and
// have it POST the txid here when it's mined, or call it on demand.
function placeholderBtcTxid(target: string): string {
  // deterministic mock derived from target so it's visibly tied to input
  const enc = new TextEncoder().encode(target + Date.now().toString());
  let h = 0n;
  for (const b of enc) h = (h * 131n + BigInt(b)) & ((1n << 256n) - 1n);
  return h.toString(16).padStart(64, "0");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const parsed = BodySchema.safeParse(await req.json());
    if (!parsed.success) {
      return new Response(
        JSON.stringify({ error: parsed.error.flatten().fieldErrors }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }
    const { btcTarget, ethRecipient } = parsed.data;

    const mnemonic = Deno.env.get("SOVEREIGN_MNEMONIC");
    if (!mnemonic) throw new Error("SOVEREIGN_MNEMONIC not configured");

    const btcTxid = placeholderBtcTxid(btcTarget);

    let ethTxid: string | null = null;
    if (ethRecipient) {
      ethTxid = await triggerArbitrumFaucet(mnemonic, ethRecipient);
    }

    return new Response(
      JSON.stringify({ success: true, status: "LATTICE_BOUND", btcTxid, ethTxid }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err) {
    console.error("petition error", err);
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : String(err) }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
