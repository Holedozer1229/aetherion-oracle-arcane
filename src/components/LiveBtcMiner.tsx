import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export type MinerStatus = {
  status: "live" | "stale" | "down";
  miner: string;
  mode: string | null;
  pool: string;
  coinbase: string;
  hashrate_hs: number | null;
  hashes_this_run: number | null;
  chunks: number | null;
  submitted: number | null;
  accepted: number | null;
  rejected: number | null;
  blocks: number | null;
  best_bits: number | null;
  counters_reset?: boolean;
  last_batch: { hashes: number; secs: number; rate_hs: number } | null;
  node: {
    status: string;
    blocks?: number | null;
    headers?: number | null;
    progress?: number | null;
    detail?: string;
  };
  updated_at: string;
  log_age_secs?: number;
  detail?: string;
};

const REFRESH_MS = 30_000;
const STALE_MS = 20 * 60_000;

function formatRate(hs: number | null): string {
  if (hs === null || hs === undefined) return "—";
  if (hs >= 1_000_000) return `${(hs / 1_000_000).toFixed(2)}M H/s`;
  if (hs >= 1_000) return `${(hs / 1_000).toFixed(1)}k H/s`;
  return `${hs} H/s`;
}

function formatNum(n: number | null): string {
  if (n === null || n === undefined) return "—";
  return n.toLocaleString("en-US");
}

function agoText(iso: string, now: number): string {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return "unknown time";
  const secs = Math.max(0, Math.floor((now - t) / 1000));
  if (secs < 60) return `${secs}s ago`;
  const mins = Math.floor(secs / 60);
  if (mins < 60) return `${mins}m ago`;
  return `${Math.floor(mins / 60)}h ${mins % 60}m ago`;
}

export default function LiveBtcMiner() {
  const [data, setData] = useState<MinerStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let cancelled = false;
    const fetchStatus = async () => {
      try {
        const res = await fetch(`/miner-status.json?t=${Date.now()}`, {
          cache: "no-store",
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as MinerStatus;
        if (!cancelled) {
          setData(json);
          setError(null);
          setNow(Date.now());
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "fetch failed");
      }
    };
    void fetchStatus();
    const id = window.setInterval(fetchStatus, REFRESH_MS);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, []);

  const isStale =
    data !== null &&
    (data.status !== "live" ||
      Date.now() - Date.parse(data.updated_at) > STALE_MS);
  const nodePct =
    data?.node?.progress !== null && data?.node?.progress !== undefined
      ? Math.round((data.node.progress ?? 0) * 1000) / 10
      : null;

  return (
    <Card
      className="border-amber-500/50 bg-gradient-to-br from-amber-950/20 via-background to-violet-950/20"
      data-testid="live-btc-miner"
    >
      <CardHeader>
        <CardTitle className="text-2xl">Live BTC Solo Miner — v11</CardTitle>
        <p className="text-sm text-muted-foreground">
          Real solo-mining stats from the live v11 miner, refreshed every 30s.
          No simulation — every number below comes from the miner log. Reward
          pays {data?.coinbase ?? "bc1qnfd75mezay3xwqvxwv32z7sh248mwf6de67ce7"}.
        </p>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {data === null && error === null && (
          <p className="text-muted-foreground">Loading live miner status…</p>
        )}
        {data === null && error !== null && (
          <div className="rounded-md border border-destructive/50 bg-destructive/10 p-3">
            <p className="font-semibold text-destructive">Waiting for miner data</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Could not fetch /miner-status.json ({error}). The miner status
              file updates every 15 minutes from the live miner — check back shortly.
            </p>
          </div>
        )}
        {data !== null && (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={
                  data.status === "live" && !isStale
                    ? "rounded-full bg-emerald-500/20 px-2 py-0.5 text-xs font-semibold text-emerald-300"
                    : "rounded-full bg-amber-500/20 px-2 py-0.5 text-xs font-semibold text-amber-300"
                }
              >
                {data.status === "live" && !isStale ? "● LIVE" : "● STALE"}
              </span>
              <span className="rounded-full bg-background/40 px-2 py-0.5 font-mono text-xs">
                mode: {data.mode ?? "—"}
              </span>
              <span className="rounded-full bg-background/40 px-2 py-0.5 font-mono text-xs">
                pool: {data.pool}
              </span>
              <span className="ml-auto text-xs text-muted-foreground">
                updated {agoText(data.updated_at, now)} (
                {new Date(data.updated_at).toISOString().replace("T", " ").slice(0, 19)} UTC)
              </span>
            </div>
            {isStale && (
              <p className="rounded-md border border-amber-500/30 bg-amber-950/20 p-2 text-xs text-amber-200">
                {data.detail ??
                  "These numbers are stale — the miner has not reported recently. Showing the last known values."}
              </p>
            )}
            <div className="grid gap-2 sm:grid-cols-3">
              <div className="rounded-md border border-border/60 bg-background/40 p-2">
                <p className="text-xs text-muted-foreground">Hashrate</p>
                <p className="font-mono text-lg">{formatRate(data.hashrate_hs)}</p>
              </div>
              <div className="rounded-md border border-border/60 bg-background/40 p-2">
                <p className="text-xs text-muted-foreground">Best hash (this run)</p>
                <p className="font-mono text-lg">
                  {data.best_bits !== null ? `${data.best_bits} bits` : "—"}
                </p>
              </div>
              <div className="rounded-md border border-border/60 bg-background/40 p-2">
                <p className="text-xs text-muted-foreground">Blocks found</p>
                <p className="font-mono text-lg">{formatNum(data.blocks)}</p>
              </div>
              <div className="rounded-md border border-border/60 bg-background/40 p-2">
                <p className="text-xs text-muted-foreground">Hashes (this run)</p>
                <p className="font-mono">{formatNum(data.hashes_this_run)}</p>
              </div>
              <div className="rounded-md border border-border/60 bg-background/40 p-2">
                <p className="text-xs text-muted-foreground">Shares submitted</p>
                <p className="font-mono">
                  {formatNum(data.submitted)} (acc {formatNum(data.accepted)} / rej{" "}
                  {formatNum(data.rejected)})
                </p>
              </div>
              <div className="rounded-md border border-border/60 bg-background/40 p-2">
                <p className="text-xs text-muted-foreground">Chunks</p>
                <p className="font-mono">{formatNum(data.chunks)}</p>
              </div>
            </div>
            <div className="rounded-md border border-border/50 bg-background/30 p-3">
              <p className="text-xs font-semibold text-muted-foreground">
                Local Bitcoin node — {data.node.status}
                {nodePct !== null ? ` · ${nodePct}% synced` : ""}
              </p>
              {data.node.blocks !== null && data.node.blocks !== undefined && (
                <p className="mt-1 font-mono text-[11px]">
                  blocks {formatNum(data.node.blocks ?? null)} / headers{" "}
                  {formatNum(data.node.headers ?? null)}
                </p>
              )}
              {data.node.status === "syncing" && (
                <p className="mt-1 text-[11px] text-muted-foreground">
                  Direct mode unlocks when the node finishes syncing; until then the
                  miner runs in pool mode.
                </p>
              )}
              {data.node.status === "unavailable" && (
                <p className="mt-1 text-[11px] text-muted-foreground">
                  Node status could not be read at the last update.
                </p>
              )}
            </div>
            {data.counters_reset && (
              <p className="text-[11px] text-muted-foreground">
                Miner counters reset on a mode re-check — showing this run&apos;s
                high-water mark.
              </p>
            )}
            <p className="text-xs text-muted-foreground">
              Solo mining is a lottery ticket at this hashrate — a block pays the
              coinbase address above. Status file refreshes every 15 minutes from
              the live miner; this panel re-reads it every 30 seconds.
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
}
