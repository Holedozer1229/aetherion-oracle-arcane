import { useState } from "react";
import { Bitcoin, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { connect, detectWallets, inscribeText, type Wallet } from "@/lib/btcWallet";
import type { FusionSnapshot } from "@/lib/aethernetFusion";

/** Builds the compact JSON payload that gets inscribed on Bitcoin. */
export function buildBtcSealPayload(snap: FusionSnapshot): string {
  return JSON.stringify({
    p: "aetherion-seal",
    v: 1,
    regime: snap.regime,
    isa: snap.lane.sealHex,
    uruu: { h: snap.uruu.height, seal: snap.uruu.sealBits, hash: snap.uruu.blockHash },
    t: new Date().toISOString(),
  });
}

export default function BtcSealPanel({ snap }: { snap: FusionSnapshot }) {
  const [busy, setBusy] = useState<Wallet | null>(null);
  const [txid, setTxid] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const payload = buildBtcSealPayload(snap);
  const wallets = detectWallets();

  const seal = async (w: Wallet) => {
    setBusy(w);
    setMsg(null);
    try {
      await connect(w);
      const res = await inscribeText(w, payload);
      setTxid(res.revealTx);
    } catch (e) {
      const m = e instanceof Error ? e.message : "Seal failed";
      setMsg(m.replace("UNISAT_HOSTED_FLOW: ", ""));
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="mt-6 rounded-lg border border-border bg-card/50 p-4">
      <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold">
        <Bitcoin className="h-4 w-4 text-amber-300" /> Seal to Bitcoin
      </h2>
      <p className="mb-3 text-xs text-muted-foreground">
        Inscribe the current fusion seal on Bitcoin mainnet as an Ordinals text inscription. Your wallet shows the fee before you sign.
      </p>
      <pre className="mb-3 overflow-x-auto rounded bg-background/60 p-2 font-mono text-[10px] text-muted-foreground">{payload}</pre>
      <div className="flex flex-wrap gap-2">
        {(["xverse", "unisat"] as Wallet[]).map((w) => (
          <Button key={w} size="sm" variant="outline" disabled={!!busy || (w === "unisat" && !wallets.includes("unisat"))} onClick={() => seal(w)}>
            {busy === w && <Loader2 className="mr-1 h-3 w-3 animate-spin" />}
            Seal with {w === "xverse" ? "Xverse" : "UniSat"}
          </Button>
        ))}
      </div>
      {txid && (
        <p className="mt-3 break-all font-mono text-[10px] text-emerald-300">
          sealed ·{" "}
          <a className="underline" href={`https://mempool.space/tx/${txid}`} target="_blank" rel="noreferrer">{txid}</a>
        </p>
      )}
      {msg && <p className="mt-3 text-xs text-destructive">{msg}</p>}
    </section>
  );
}
