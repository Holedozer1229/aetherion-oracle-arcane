import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  FALLBACK_VACUUM_STATUS,
  LIQUIDITY_BERTH,
  MIND_OF_THE_COSMOS,
  MIND_STATUS_PATH,
  compoundIntoLiquidity,
  cosmosCopy,
  readVacuumProfit,
  type CosmosVacuumProfit,
  type LiquidityCompound,
} from "@/lib/mindOfTheCosmos";

export default function MindOfTheCosmosDeck() {
  const copy = cosmosCopy();
  const [profit, setProfit] = useState<CosmosVacuumProfit | null>(null);
  const [compound, setCompound] = useState<LiquidityCompound | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`${MIND_STATUS_PATH}?t=${Date.now()}`);
      if (!res.ok) throw new Error(`status ${res.status}`);
      const json = await res.json();
      const p = readVacuumProfit(json);
      setProfit(p);
      setCompound(compoundIntoLiquidity({ netWei: p.netWei, intervalMs: p.intervalMs }));
      setError(null);
    } catch (e) {
      const p = readVacuumProfit(FALLBACK_VACUUM_STATUS);
      setProfit(p);
      setCompound(compoundIntoLiquidity({ netWei: p.netWei, intervalMs: p.intervalMs }));
      setError(e instanceof Error ? e.message : "status unavailable");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load, tick]);

  useEffect(() => {
    const id = window.setInterval(() => setTick((n) => n + 1), 60_000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="space-y-8" data-testid="mind-of-the-cosmos-deck">
      <header className="space-y-3">
        <Badge variant="outline" className="tracking-[0.28em] uppercase text-[10px]">
          Vercel · 24/7 · mainnet
        </Badge>
        <h1
          id="mind-cosmos-heading"
          className="font-display text-4xl md:text-5xl tracking-tight text-foreground"
        >
          {MIND_OF_THE_COSMOS}
        </h1>
        <p className="text-muted-foreground font-serif text-lg leading-relaxed">{copy.tagline}</p>
        <p className="text-sm text-muted-foreground/90 leading-relaxed">{copy.body}</p>
      </header>

      <div className="flex flex-wrap gap-3">
        <Button data-testid="mind-generate-profit" onClick={() => setTick((n) => n + 1)}>
          <RefreshCw className="mr-2 h-4 w-4" />
          Generate profit now
        </Button>
        <Button variant="outline" asChild>
          <Link to="/black-pearl">Black Pearl helm</Link>
        </Button>
      </div>

      {error && (
        <p className="text-sm text-destructive" data-testid="mind-status-error">
          Watch feed unavailable ({error}). Helm still compounds the last known leftover.
        </p>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <Card data-testid="mind-profit-card">
          <CardContent className="p-6 space-y-2">
            <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Last cycle</p>
            <p className="text-3xl font-display">{profit?.verdict ?? "…"}</p>
            <p className="text-sm text-muted-foreground">
              Net <span className="text-foreground font-mono">{(profit?.netEth ?? 0).toFixed(6)}</span> ETH
              {compound ? ` · $${compound.extractedUsd.toFixed(2)}` : ""}
            </p>
            <p className="text-xs text-muted-foreground">
              Cycle {profit?.cycle ?? 0} · {profit?.mode ?? "dry-run"} · refresh 60s
            </p>
          </CardContent>
        </Card>
        <Card data-testid="mind-liquidity-card">
          <CardContent className="p-6 space-y-2">
            <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Compound in liquidity</p>
            <p className="text-3xl font-display">
              {(compound?.reinvestEth ?? 0).toFixed(6)}{" "}
              <span className="text-base text-muted-foreground">ETH</span>
            </p>
            <p className="text-sm text-muted-foreground">
              100% of net → {compound?.pair ?? "SKYNT / WETH"}
            </p>
            <p className="text-xs font-mono break-all text-muted-foreground">{LIQUIDITY_BERTH}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="p-6 space-y-3 text-sm leading-relaxed">
          <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">24/7 loop</p>
          <ol className="list-decimal pl-5 space-y-1 text-muted-foreground">
            <li>Vacuum own-wallet leftover (value &gt; live fee).</li>
            <li>Reinvest 100% of net into the liquidity berth.</li>
            <li>Watch again in 60s. No new dust → no new profit.</li>
          </ol>
          <p className="text-xs text-muted-foreground">
            Recurring-day figure if the same leftover appeared every cycle: $
            {(compound?.ifRecurringUsdPerDay ?? 0).toFixed(2)} — accounting fiction, not a promise.
            {CANONICAL_NOTE}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

const CANONICAL_NOTE = " 137 ETH proof-ledger is excluded.";
