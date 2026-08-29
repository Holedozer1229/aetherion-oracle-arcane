import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ExternalLink, Flame, RefreshCw, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { HELM_PIPELINES } from "@/lib/helmPipelines";
import { clearBurnerWallet, createBurnerWallet, loadOrCreateBurner, type BurnerWallet } from "@/lib/burnerWallet";
import { connectInjectedWallet, rainbowDeepLink } from "@/lib/rainbowDeepLink";
import { LAST_VACUUM_NET_WEI } from "@/lib/engineSelfFund";
import { ETH_USD_ORACLE } from "@/lib/pirateTreasureFunding";

type FeedHint = { label: string; value: string };

function shortAddr(a: string) {
  return `${a.slice(0, 6)}…${a.slice(-4)}`;
}

export default function HelmDashboard() {
  const [burner, setBurner] = useState<BurnerWallet | null>(null);
  const [injected, setInjected] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [feeds, setFeeds] = useState<Record<string, FeedHint>>({});

  const rainbowHref = useMemo(() => rainbowDeepLink("/"), []);

  useEffect(() => {
    setBurner(loadOrCreateBurner());
  }, []);

  useEffect(() => {
    void (async () => {
      const next: Record<string, FeedHint> = {};
      await Promise.all(
        HELM_PIPELINES.filter((p) => p.feed).map(async (p) => {
          try {
            const res = await fetch(`${p.feed}?t=${Date.now()}`);
            if (!res.ok) return;
            const json = (await res.json()) as Record<string, unknown>;
            const usd =
              (json as { extractableUsd?: number; usdPerDryRun?: number; honesty?: { usdPerDryRun?: number } })
                .extractableUsd ??
              (json as { usdPerDryRun?: number }).usdPerDryRun ??
              (json as { honesty?: { usdPerDryRun?: number } }).honesty?.usdPerDryRun;
            const note = typeof json.note === "string" ? json.note : p.status;
            next[p.id] = {
              label: p.label,
              value: typeof usd === "number" ? `$${usd.toFixed(2)}` : note.slice(0, 72),
            };
          } catch {
            /* feed optional */
          }
        }),
      );
      setFeeds(next);
    })();
  }, []);

  const mintBurner = useCallback(() => {
    setBurner(createBurnerWallet());
  }, []);

  const connectRainbow = useCallback(async () => {
    setErr(null);
    const eth = (window as unknown as { ethereum?: Parameters<typeof connectInjectedWallet>[0] }).ethereum;
    const session = await connectInjectedWallet(eth);
    if (session) {
      setInjected(session.address);
      return;
    }
    window.open(rainbowHref, "_blank", "noopener,noreferrer");
  }, [rainbowHref]);

  const stockUsd = ((Number(LAST_VACUUM_NET_WEI) / 1e18) * ETH_USD_ORACLE).toFixed(2);

  return (
    <section className="w-full" data-testid="helm-dashboard">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[10px] uppercase tracking-[0.25em] text-muted-foreground">Mainnet helm</p>
          <h2 className="font-saga text-2xl sm:text-3xl">Dashboard · burner + Rainbow · every pipeline</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Leftover stock ≈ ${stockUsd} once. Operator L1 is empty — pipelines stay fail-closed until gas or a vault key.
          </p>
        </div>
        <Badge variant="outline" className="tracking-[0.18em] uppercase text-[10px]">
          Live reads · no invented 137 ETH
        </Badge>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="border-violet-500/30 bg-card/40" data-testid="helm-wallet-card">
          <CardContent className="space-y-3 p-5">
            <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">SDK burner wallet</p>
            <p className="font-mono text-lg" data-testid="helm-burner-address">
              {burner ? shortAddr(burner.address) : "…"}
            </p>
            <p className="text-xs text-muted-foreground">
              Session-only viem key. Address is shown; the secret never leaves this tab and is not a vault key.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={mintBurner}>
                <Flame className="mr-2 h-3.5 w-3.5" /> New burner
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  clearBurnerWallet();
                  setBurner(null);
                }}
              >
                Clear
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="border-cyan-500/30 bg-card/40" data-testid="helm-rainbow-card">
          <CardContent className="space-y-3 p-5">
            <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Rainbow Wallet</p>
            <p className="font-mono text-lg">{injected ? shortAddr(injected) : "not connected"}</p>
            <p className="text-xs text-muted-foreground">
              Injected Rainbow if present, otherwise the official deep link opens this dapp in Rainbow.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={() => void connectRainbow()}>
                <Wallet className="mr-2 h-3.5 w-3.5" /> Connect / open Rainbow
              </Button>
              <Button size="sm" variant="outline" asChild>
                <a href={rainbowHref} target="_blank" rel="noreferrer">
                  Deep link <ExternalLink className="ml-1 h-3 w-3" />
                </a>
              </Button>
            </div>
            {err && <p className="text-xs text-destructive">{err}</p>}
          </CardContent>
        </Card>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3" data-testid="helm-pipeline-grid">
        {HELM_PIPELINES.map((p) => (
          <Link key={p.id} to={p.path} className="group">
            <Card className="h-full border-border/50 bg-card/30 transition-colors group-hover:border-violet-500/50">
              <CardContent className="space-y-2 p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-saga text-base">{p.label}</h3>
                  <Badge variant="outline" className="text-[10px] uppercase tracking-wider">
                    {p.status}
                  </Badge>
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">{p.blurb}</p>
                {feeds[p.id] && (
                  <p className="font-mono text-xs text-violet-200">{feeds[p.id].value}</p>
                )}
                <p className="text-[10px] font-mono text-muted-foreground/80">{p.script}</p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      <p className="mt-4 text-center text-xs text-muted-foreground">
        <RefreshCw className="mr-1 inline h-3 w-3" />
        Feeds refresh on load from <span className="font-mono">/treasure/*.json</span>. Broadcasts stay fail-closed
        without L1 gas.
      </p>
    </section>
  );
}
