import { useEffect, useState } from "react";
import { Bitcoin, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Link } from "react-router-dom";
import { saveSeal } from "@/lib/sealHistory";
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

type ChainStatus =
  | { state: "searching" }
  | { state: "mempool"; feeSats: number }
  | { state: "confirmed"; height: number; confirmations: number; feeSats: number };

const TXID_RE = /^[0-9a-f]{64}$/i;
const STORE = "aetherion.btcSeal.txid";

/** Polls mempool.space for the real Bitcoin mainnet status of a txid. */
function useBtcTxStatus(txid: string | null): ChainStatus | null {
  const [status, setStatus] = useState<ChainStatus | null>(null);
  useEffect(() => {
    if (!txid) return setStatus(null);
    let stop = false;
    setStatus({ state: "searching" });
    const poll = async () => {
      try {
        const r = await fetch(`https://mempool.space/api/tx/${txid}`);
        if (r.ok) {
          const tx = await r.json();
          if (tx.status?.confirmed) {
            const tip = Number(await (await fetch("https://mempool.space/api/blocks/tip/height")).text());
            if (!stop)
              setStatus({
                state: "confirmed",
                height: tx.status.block_height,
                confirmations: tip - tx.status.block_height + 1,
                feeSats: tx.fee,
              });
          } else if (!stop) setStatus({ state: "mempool", feeSats: tx.fee });
        }
      } catch {
        /* keep last status, retry */
      }
    };
    poll();
    const id = setInterval(poll, 20_000);
    return () => {
      stop = true;
      clearInterval(id);
    };
  }, [txid]);
  return status;
}

export default function BtcSealPanel({ snap }: { snap: FusionSnapshot }) {
  const [busy, setBusy] = useState<Wallet | null>(null);
  const [txid, setTxid] = useState<string | null>(() => localStorage.getItem(STORE));
  const [manual, setManual] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [historyMessage, setHistoryMessage] = useState<string | null>(null);
  const payload = buildBtcSealPayload(snap);
  const wallets = detectWallets();
  const status = useBtcTxStatus(txid);

  const track = (id: string) => {
    const normalized = id.trim().toLowerCase();
    setTxid(normalized);
    localStorage.setItem(STORE, normalized);
    setHistoryMessage("Saving to seal history…");
    void saveSeal(normalized).then(() => setHistoryMessage("Saved to your private seal history.")).catch(e => setHistoryMessage(e.message));
  };

  const seal = async (w: Wallet) => {
    setBusy(w);
    setMsg(null);
    try {
      await connect(w);
      const res = await inscribeText(w, payload);
      track(res.revealTx);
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
        <Bitcoin className="h-4 w-4 text-primary" /> Seal to Bitcoin
      </h2>
      <p className="mb-3 text-xs text-muted-foreground">
        Inscribes the current fusion seal on Bitcoin mainnet as an Ordinals text inscription, paid from your wallet. Status below is read live from the Bitcoin network.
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
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const v = manual.trim();
          if (TXID_RE.test(v)) {
            track(v);
            setManual("");
            setMsg(null);
          } else setMsg("That doesn't look like a Bitcoin transaction ID (64 hex characters).");
        }}
      >
        <Input value={manual} onChange={(e) => setManual(e.target.value)} placeholder="Paste a reveal txid to track" className="h-8 font-mono text-[10px]" />
        <Button size="sm" type="submit" variant="secondary">Track</Button>
      </form>
      {txid && (
        <div className="mt-3 space-y-1 font-mono text-[10px]">
          <a className="block break-all underline text-primary" href={`https://mempool.space/tx/${txid}`} target="_blank" rel="noreferrer">{txid}</a>
          <p className="text-muted-foreground" aria-live="polite">
            {status?.state === "searching" && "Looking for the transaction on Bitcoin…"}
            {status?.state === "mempool" && `In mempool · fee ${status.feeSats} sats · waiting for a block`}
            {status?.state === "confirmed" &&
              `Confirmed in block ${status.height} · ${status.confirmations} confirmation${status.confirmations === 1 ? "" : "s"} · fee ${status.feeSats} sats`}
          </p>
          {status?.state === "confirmed" && (
            <a className="block underline text-primary" href={`https://ordinals.com/inscription/${txid}i0`} target="_blank" rel="noreferrer">View inscription</a>
          )}
        </div>
      )}
      {msg && <p className="mt-3 text-xs text-destructive">{msg}</p>}
      {historyMessage && <p role="status" className="mt-3 text-xs text-muted-foreground">{historyMessage}</p>}
      <Link to="/seal-history" className="mt-3 inline-block text-xs text-primary underline">View Bitcoin seal history</Link>
    </section>
  );
}
