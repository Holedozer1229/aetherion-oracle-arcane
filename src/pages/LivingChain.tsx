import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  ArrowDownRight,
  ArrowLeft,
  ArrowUpRight,
  Blocks,
  Clock3,
  Cpu,
  Database,
  ExternalLink,
  Globe2,
  LoaderCircle,
  Radio,
  RefreshCw,
  Search,
  Waves,
} from "lucide-react";
import { PageHead } from "@/components/PageHead";
import { ExcalNodeStatusPanel } from "@/components/ExcalNodeStatusPanel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { excaliburGet } from "@/lib/excaliburRpc";

type BlockSummary = {
  height: number;
  hash: string;
  prev?: string;
  time: number;
  tx_count: number;
  txids: string[];
};

type Mempool = {
  size: number;
  bytes: number;
  transactions: { txid: string; size_bytes: number }[];
};

type ChainMetrics = {
  chain_height?: number;
  avg_block_time?: number;
  hashrate_estimate?: number;
  uptime_seconds?: number;
};

type NetworkInfo = {
  connections: number;
  network_active: boolean;
};

type ConnectionState = "connecting" | "live" | "stale";

function shortHash(value: string, start = 12, end = 8) {
  return value.length > start + end ? `${value.slice(0, start)}…${value.slice(-end)}` : value;
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatTime(seconds: number) {
  const date = new Date(seconds * 1000);
  return Number.isNaN(date.getTime())
    ? "Time unavailable"
    : date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "medium" });
}

function StatCard({
  label,
  value,
  detail,
  icon: Icon,
  accent = "cyan",
}: {
  label: string;
  value: string;
  detail: string;
  icon: typeof Activity;
  accent?: "cyan" | "violet" | "green" | "amber";
}) {
  const colors = {
    cyan: "text-cyan-300 border-cyan-300/15 bg-cyan-300/[0.06]",
    violet: "text-violet-300 border-violet-300/15 bg-violet-300/[0.06]",
    green: "text-emerald-300 border-emerald-300/15 bg-emerald-300/[0.06]",
    amber: "text-amber-300 border-amber-300/15 bg-amber-300/[0.06]",
  }[accent];

  return (
    <div className="rounded-2xl border border-white/[0.08] bg-[#0b1220]/80 p-4 shadow-[0_12px_42px_-28px_rgba(0,0,0,0.9)] sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-slate-500">{label}</p>
          <p className="mt-3 font-mono text-2xl font-medium tracking-tight text-slate-100">{value}</p>
          <p className="mt-1 text-xs text-slate-500">{detail}</p>
        </div>
        <span className={`rounded-xl border p-2.5 ${colors}`}>
          <Icon className="h-4 w-4" />
        </span>
      </div>
    </div>
  );
}

export default function LivingChain() {
  const [blocks, setBlocks] = useState<BlockSummary[]>([]);
  const [mempool, setMempool] = useState<Mempool | null>(null);
  const [metrics, setMetrics] = useState<ChainMetrics | null>(null);
  const [network, setNetwork] = useState<NetworkInfo | null>(null);
  const [connection, setConnection] = useState<ConnectionState>("connecting");
  const [error, setError] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const [initialLoading, setInitialLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const requestInFlight = useRef(false);

  const refresh = useCallback(async () => {
    if (requestInFlight.current) return;
    requestInFlight.current = true;
    try {
      const [recent, pool, nodeMetrics, nodeNetwork] = await Promise.all([
        excaliburGet.recentBlocks<BlockSummary[]>(12),
        excaliburGet.mempool<Mempool>(),
        excaliburGet.metrics<ChainMetrics>(),
        excaliburGet.networkInfo<NetworkInfo>(),
      ]);
      setBlocks(recent);
      setMempool(pool);
      setMetrics(nodeMetrics);
      setNetwork(nodeNetwork);
      setConnection("live");
      setError(null);
      setUpdatedAt(Date.now());
    } catch (reason) {
      setConnection("stale");
      setError(reason instanceof Error ? reason.message : "The node did not return valid RPC data.");
    } finally {
      requestInFlight.current = false;
      setInitialLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), 12_000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const normalizedSearch = search.trim().replace(/^#/, "").toLowerCase();
  const visibleBlocks = useMemo(() => {
    if (!normalizedSearch) return blocks;
    return blocks.filter((block) =>
      String(block.height).includes(normalizedSearch) ||
      block.hash.toLowerCase().includes(normalizedSearch) ||
      block.txids.some((txid) => txid.toLowerCase().includes(normalizedSearch)),
    );
  }, [blocks, normalizedSearch]);
  const visibleTransactions = useMemo(() => {
    const rows = mempool?.transactions ?? [];
    if (!normalizedSearch) return rows;
    return rows.filter((tx) => tx.txid.toLowerCase().includes(normalizedSearch));
  }, [mempool, normalizedSearch]);

  const submitSearch = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const query = search.trim().replace(/^#/, "");
    setSearchError(null);
    if (!query) return;
    if (!/^(?:\d+|[a-fA-F0-9]{64})$/.test(query)) {
      if (visibleBlocks.length || visibleTransactions.length) return;
      setSearchError("Search by block height, 64-character block hash, or transaction ID in the live window.");
      return;
    }
    const exactLocalBlock = blocks.some((block) =>
      /^\d+$/.test(query)
        ? block.height === Number(query)
        : block.hash.toLowerCase() === query.toLowerCase(),
    );
    const exactLocalTransaction = visibleTransactions.some(
      (transaction) => transaction.txid.toLowerCase() === query.toLowerCase(),
    ) || blocks.some((block) => block.txids.some((txid) => txid.toLowerCase() === query.toLowerCase()));
    if (exactLocalBlock || exactLocalTransaction) return;

    setSearching(true);
    try {
      const block = await excaliburGet.blockSummary<BlockSummary>(
        /^\d+$/.test(query) ? Number(query) : query,
      );
      setBlocks((current) => [block, ...current.filter((item) => item.hash !== block.hash)]
        .sort((a, b) => b.height - a.height));
      setSearchError(null);
    } catch (reason) {
      setSearchError(
        reason instanceof Error
          ? `${reason.message}. Transaction lookup covers the live mempool and the recent-block window.`
          : "No matching block found. Transaction lookup covers the live mempool and recent blocks.",
      );
    } finally {
      setSearching(false);
    }
  };

  const headerHeight = metrics?.chain_height ?? blocks[0]?.height;
  const connectionLabel = connection === "live" ? "Node connected" : connection === "stale" ? "Node unavailable" : "Connecting";

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#050914] text-slate-100">
      <PageHead
        title="Living Chain — Aetherion Excalibur"
        description="A live, searchable view of the Aetherion Excalibur chain tip, recent blocks, peers, and mempool."
        path="/living-chain"
      />
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -top-40 left-1/3 h-[36rem] w-[36rem] rounded-full bg-cyan-500/[0.08] blur-[120px]" />
        <div className="absolute right-[-12rem] top-[35rem] h-[30rem] w-[30rem] rounded-full bg-violet-600/[0.08] blur-[120px]" />
        <div className="absolute inset-0 opacity-[0.035] [background-image:linear-gradient(rgba(148,163,184,.35)_1px,transparent_1px),linear-gradient(90deg,rgba(148,163,184,.35)_1px,transparent_1px)] [background-size:48px_48px]" />
      </div>

      <div className="relative mx-auto max-w-7xl px-4 pb-16 pt-5 sm:px-7 lg:px-10">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-5">
          <div className="flex items-center gap-3">
            <Link
              to="/dashboard"
              className="rounded-xl border border-white/10 bg-white/[0.03] p-2.5 text-slate-400 transition hover:border-cyan-300/30 hover:text-cyan-200"
              aria-label="Back to Oracle dashboard"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-cyan-300/20 bg-cyan-300/[0.08] text-cyan-200">
              <Activity className="h-4 w-4" />
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-[0.24em] text-slate-500">Aetherion / Excalibur</div>
              <div className="mt-0.5 text-sm font-medium tracking-wide text-slate-200">Chain observatory</div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 rounded-full border border-white/[0.09] bg-white/[0.03] px-3 py-1.5">
              <span className={`relative flex h-2 w-2 ${connection === "live" ? "" : "opacity-60"}`}>
                {connection === "live" && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />}
                <span className={`relative h-2 w-2 rounded-full ${connection === "live" ? "bg-emerald-400" : connection === "stale" ? "bg-rose-400" : "bg-amber-300"}`} />
              </span>
              <span className="text-[10px] uppercase tracking-[0.14em] text-slate-300">{connectionLabel}</span>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void refresh()}
              disabled={initialLoading}
              className="h-9 border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.07] hover:text-white"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${initialLoading ? "animate-spin" : ""}`} />
              <span className="hidden sm:inline">Refresh</span>
            </Button>
          </div>
        </header>

        <section className="relative mt-8 overflow-hidden rounded-[1.75rem] border border-cyan-200/[0.14] bg-gradient-to-br from-[#101d31]/95 via-[#0c1424]/95 to-[#100f22]/95 px-6 py-8 shadow-[0_24px_100px_-50px_rgba(34,211,238,.32)] sm:px-9 sm:py-11">
          <div aria-hidden className="absolute inset-y-0 right-0 hidden w-[43%] lg:block">
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_65%_50%,rgba(34,211,238,.14),transparent_60%)]" />
            <div className="absolute right-14 top-1/2 h-64 w-64 -translate-y-1/2 rounded-full border border-cyan-200/10" />
            <div className="absolute right-24 top-1/2 h-44 w-44 -translate-y-1/2 rounded-full border border-violet-200/10" />
            <div className="absolute right-14 top-1/2 h-64 w-64 -translate-y-1/2 animate-[spin_44s_linear_infinite] rounded-full border border-transparent border-t-cyan-200/40" />
            <div className="absolute right-[11.5rem] top-1/2 h-2 w-2 -translate-y-1/2 rounded-full bg-cyan-200 shadow-[0_0_20px_5px_rgba(103,232,249,.7)]" />
          </div>
          <div className="relative max-w-2xl">
            <div className="flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.28em] text-cyan-200/80">
              <Waves className="h-3.5 w-3.5" /> Live network telemetry
            </div>
            <h1 className="mt-5 max-w-xl text-4xl font-light leading-[1.08] tracking-[-0.045em] text-white sm:text-5xl lg:text-[3.7rem]">
              A living chain,
              <span className="block bg-gradient-to-r from-cyan-200 via-sky-100 to-violet-200 bg-clip-text text-transparent">seen as it moves.</span>
            </h1>
            <p className="mt-5 max-w-xl text-sm leading-6 text-slate-400 sm:text-base sm:leading-7">
              Read the EXCAL network at its source: follow the latest validated blocks, watch unconfirmed
              transactions gather in the mempool, and inspect the node’s current heartbeat. Read-only,
              refreshed continuously, grounded in node RPC.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 text-[10px] uppercase tracking-[0.16em] text-slate-500">
              <span className="inline-flex items-center gap-2"><Radio className="h-3.5 w-3.5 text-cyan-300" /> Local node RPC</span>
              <span className="inline-flex items-center gap-2"><Clock3 className="h-3.5 w-3.5 text-violet-300" /> 12-second refresh</span>
              <span className="inline-flex items-center gap-2"><Database className="h-3.5 w-3.5 text-emerald-300" /> Read-only explorer</span>
            </div>
          </div>
        </section>

        <ExcalNodeStatusPanel />

        <section aria-label="Live chain statistics" className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Chain height" value={headerHeight?.toLocaleString() ?? "—"} detail="Latest active block" icon={Blocks} accent="cyan" />
          <StatCard label="Mempool" value={mempool ? mempool.size.toLocaleString() : "—"} detail={mempool ? `${formatBytes(mempool.bytes)} awaiting inclusion` : "Pending transactions"} icon={ArrowDownRight} accent="violet" />
          <StatCard label="Connected peers" value={connection === "live" ? network?.connections.toString() ?? "—" : "—"} detail={network?.network_active ? "P2P network active" : "Node RPC only"} icon={Globe2} accent="green" />
          <StatCard label="Mean block interval" value={metrics?.avg_block_time ? `${metrics.avg_block_time.toFixed(1)}s` : "—"} detail={updatedAt ? `Updated ${new Date(updatedAt).toLocaleTimeString()}` : "Awaiting node telemetry"} icon={Cpu} accent="amber" />
        </section>

        <form onSubmit={submitSearch} className="mt-7">
          <label htmlFor="chain-search" className="mb-2 block text-[10px] font-medium uppercase tracking-[0.2em] text-slate-500">
            Search the chain
          </label>
          <div className="flex gap-2 rounded-2xl border border-white/[0.09] bg-[#0b1220]/90 p-2 shadow-[0_12px_42px_-28px_rgba(0,0,0,.9)] focus-within:border-cyan-300/30">
            <Search className="ml-2 mt-2.5 h-4 w-4 shrink-0 text-cyan-200/70" />
            <Input
              id="chain-search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setSearchError(null);
              }}
              placeholder="Block height, block hash, or mempool transaction ID"
              className="h-9 border-0 bg-transparent font-mono text-xs text-slate-100 shadow-none placeholder:text-slate-600 focus-visible:ring-0"
              autoComplete="off"
              spellCheck={false}
            />
            <Button type="submit" disabled={searching || !search.trim()} className="h-9 shrink-0 bg-cyan-200 px-4 text-xs font-medium text-slate-950 hover:bg-cyan-100">
              {searching ? <LoaderCircle className="h-4 w-4 animate-spin" /> : "Inspect"}
            </Button>
          </div>
          {searchError && <p role="status" className="mt-2 text-xs text-rose-300">{searchError}</p>}
          {normalizedSearch && !searchError && (
            <p className="mt-2 text-[11px] text-slate-500">
              Filtering recent blocks and live mempool; submit a height or block hash to inspect any indexed block.
            </p>
          )}
        </form>

        {error && (
          <div role="status" className="mt-5 rounded-xl border border-rose-300/20 bg-rose-300/[0.06] px-4 py-3 text-xs text-rose-200">
            Node data is unavailable: {error}. The displayed data may be stale; check that the Excalibur node is running.
          </div>
        )}

        <div className="mt-7 grid items-start gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(19rem,.8fr)]">
          <section className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0b1220]/85">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] px-5 py-4">
              <div className="flex items-center gap-3">
                <span className="rounded-lg border border-cyan-300/15 bg-cyan-300/[0.06] p-2 text-cyan-200"><Blocks className="h-4 w-4" /></span>
                <div>
                  <h2 className="text-sm font-medium tracking-wide text-slate-100">Recent blocks</h2>
                  <p className="mt-0.5 text-[11px] text-slate-500">Active chain · latest 12</p>
                </div>
              </div>
              <span className="text-[10px] uppercase tracking-[0.16em] text-slate-500">{visibleBlocks.length} shown</span>
            </div>
            <div className="divide-y divide-white/[0.06]">
              {initialLoading && blocks.length === 0 && (
                <div className="flex items-center gap-3 px-5 py-10 text-sm text-slate-500">
                  <LoaderCircle className="h-4 w-4 animate-spin text-cyan-200" /> Establishing node link…
                </div>
              )}
              {!initialLoading && visibleBlocks.length === 0 && (
                <div className="px-5 py-10 text-center text-sm text-slate-500">
                  {blocks.length ? "No recent block matches this search." : "No block data returned by the node."}
                </div>
              )}
              {visibleBlocks.map((block, index) => (
                <article key={`${block.height}-${block.hash}`} className="group px-5 py-4 transition hover:bg-white/[0.025]">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-cyan-200/10 bg-cyan-200/[0.05] font-mono text-[10px] text-cyan-100">
                      {index === 0 && connection === "live" ? <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-300" /> : <Blocks className="h-4 w-4 text-cyan-200/70" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="font-mono text-sm font-medium text-cyan-100">#{block.height.toLocaleString()}</span>
                        <span className="text-[11px] text-slate-500">{formatTime(block.time)}</span>
                      </div>
                      <p className="mt-2 truncate font-mono text-[11px] text-slate-400" title={block.hash}>{shortHash(block.hash, 18, 12)}</p>
                      <div className="mt-3 flex flex-wrap items-center gap-3 text-[10px] uppercase tracking-[0.12em] text-slate-500">
                        <span className="inline-flex items-center gap-1.5"><Database className="h-3 w-3" /> {block.tx_count} transactions</span>
                        {block.prev && <span className="hidden items-center gap-1 sm:inline-flex"><ArrowUpRight className="h-3 w-3" /> parent {shortHash(block.prev, 8, 6)}</span>}
                      </div>
                    </div>
                    <span className="mt-1 hidden rounded-full border border-emerald-300/10 bg-emerald-300/[0.04] px-2 py-1 text-[9px] uppercase tracking-wider text-emerald-200/70 sm:inline-flex">
                      Confirmed
                    </span>
                  </div>
                  {block.txids.length > 0 && (
                    <details className="ml-[3.25rem] mt-3">
                      <summary className="cursor-pointer text-[10px] text-slate-500 transition hover:text-cyan-200">
                        View {block.txids.length} transaction IDs
                      </summary>
                      <ul className="mt-2 space-y-1.5 border-l border-white/10 pl-3">
                        {block.txids.slice(0, 20).map((txid) => (
                          <li key={txid} className="break-all font-mono text-[10px] text-slate-400">{txid}</li>
                        ))}
                        {block.txids.length > 20 && <li className="text-[10px] text-slate-500">and {block.txids.length - 20} more</li>}
                      </ul>
                    </details>
                  )}
                </article>
              ))}
            </div>
          </section>

          <section className="overflow-hidden rounded-2xl border border-violet-200/[0.12] bg-[#0b1220]/85">
            <div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4">
              <div className="flex items-center gap-3">
                <span className="rounded-lg border border-violet-300/15 bg-violet-300/[0.06] p-2 text-violet-200"><ArrowDownRight className="h-4 w-4" /></span>
                <div>
                  <h2 className="text-sm font-medium tracking-wide text-slate-100">Mempool</h2>
                  <p className="mt-0.5 text-[11px] text-slate-500">Unconfirmed · node local view</p>
                </div>
              </div>
              <span className="rounded-full border border-violet-200/15 bg-violet-200/[0.05] px-2.5 py-1 font-mono text-[10px] text-violet-100">
                {mempool?.size.toLocaleString() ?? "—"}
              </span>
            </div>
            <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-3 text-[10px] uppercase tracking-[0.13em] text-slate-500">
              <span>Transaction ID</span><span>{mempool ? formatBytes(mempool.bytes) : "—"} total</span>
            </div>
            <div className="max-h-[36rem] divide-y divide-white/[0.05] overflow-y-auto">
              {initialLoading && !mempool && (
                <div className="flex items-center gap-2 px-5 py-8 text-xs text-slate-500"><LoaderCircle className="h-3.5 w-3.5 animate-spin" /> Reading pending transactions…</div>
              )}
              {!initialLoading && visibleTransactions.length === 0 && (
                <div className="px-5 py-8 text-xs leading-5 text-slate-500">
                  {mempool?.size ? "No pending transaction matches this search." : "The node reports an empty mempool."}
                </div>
              )}
              {visibleTransactions.map((transaction) => (
                <div key={transaction.txid} className="px-5 py-3.5 transition hover:bg-violet-200/[0.025]">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="break-all font-mono text-[10px] leading-5 text-violet-100/85" title={transaction.txid}>{transaction.txid}</p>
                      <p className="mt-1 text-[10px] text-slate-500">{formatBytes(transaction.size_bytes)} · awaiting confirmation</p>
                    </div>
                    <ArrowDownRight className="mt-1 h-3.5 w-3.5 shrink-0 text-violet-300/60" />
                  </div>
                </div>
              ))}
            </div>
            <div className="border-t border-white/[0.07] px-5 py-3 text-[10px] leading-5 text-slate-500">
              Pending transactions are node-local and may differ between peers.
            </div>
          </section>
        </div>

        <footer className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] pt-5 text-[10px] uppercase tracking-[0.14em] text-slate-600">
          <span className="inline-flex items-center gap-2"><Activity className="h-3.5 w-3.5 text-cyan-300/60" /> Source: Excalibur node JSON-RPC</span>
          <span>{updatedAt ? `Last synchronized ${new Date(updatedAt).toLocaleTimeString()}` : "Waiting for first node response"}</span>
          <Link to="/dashboard" className="inline-flex items-center gap-1.5 text-slate-400 transition hover:text-cyan-200">
            Oracle dashboard <ExternalLink className="h-3 w-3" />
          </Link>
        </footer>
      </div>
    </main>
  );
}
