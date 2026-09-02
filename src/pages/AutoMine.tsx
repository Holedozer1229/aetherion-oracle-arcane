// /caduceus/speculative/auto-mine — honest auto-mine discovery + 24/7 daemon status
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Cpu, Pickaxe, AlertTriangle, RefreshCw } from "lucide-react";
import { PageHead } from "@/components/PageHead";
import GalacticBackground from "@/components/GalacticBackground";
import SiteFooter from "@/components/SiteFooter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AETHERION } from "@/lib/brand";
import { AUTO_MINE_HONESTY, AUTO_MINE_STATUS_PATH } from "@/lib/mining/autoMineDiscovery";
import { DEEP_DUST_SCAN_PATH } from "@/lib/findAllDustDeep";

type AutoMineStatus = {
  kind: string;
  updatedAt: string;
  mode: string;
  iteration: number;
  discovery?: {
    bestTarget?: { id: string; label: string; verdict: string; expectedRewardPerDay: string };
    targets?: Array<{ id: string; verdict: string; mineable: boolean; label: string }>;
    wormholeCandidate?: { candidateHash: string; meetsTetraDifficulty: boolean };
    proofLedger?: { eth: number; spendable: boolean };
  };
  lastMine?: { mined: boolean; tetraTipHash: string | null; tetraHeight: number | null };
  dustFlywheel?: { spendableKeyedEth: number; deepNewFinds: number };
  heartbeat?: { tmuxHint: string; daemon24_7: boolean };
  honestSummary?: string;
};

type DeepDustSummary = {
  deepNewFinds?: Array<{ deepSurface: string; chain: string; amountDisplay: string; symbol: string }>;
  surfacesProbed?: string[];
  honestDeepSummary?: string;
};

export default function AutoMinePage() {
  const [status, setStatus] = useState<AutoMineStatus | null>(null);
  const [deep, setDeep] = useState<DeepDustSummary | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = async () => {
    setLoading(true);
    try {
      const [sRes, dRes] = await Promise.all([
        fetch(AUTO_MINE_STATUS_PATH).then((r) => (r.ok ? r.json() : null)),
        fetch(DEEP_DUST_SCAN_PATH).then((r) => (r.ok ? r.json() : null)),
      ]);
      setStatus(sRes);
      setDeep(dRes);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refresh();
  }, []);

  return (
    <div className="relative min-h-screen bg-[#050508] text-[#e8e4dc]">
      <GalacticBackground />
      <PageHead
        title={`Auto-Mine · ${AETHERION}`}
        description="Honest speculative auto-mine discovery — Tetra-PoW local only. BTC/ETH mainnet FAIL_CLOSED."
        path="/caduceus/speculative/auto-mine"
      />

      <main className="relative z-10 mx-auto max-w-2xl px-5 py-12 md:py-20" data-testid="auto-mine-page">
        <nav className="mb-8 flex items-center gap-1.5 text-xs text-[#8a8494]">
          <Link to="/" className="hover:text-[#e8e4dc]">Aetherion</Link>
          <ChevronRight className="h-3 w-3" />
          <Link to="/caduceus/speculative" className="hover:text-[#e8e4dc]">Speculative</Link>
          <ChevronRight className="h-3 w-3" />
          <span>Auto-Mine</span>
        </nav>

        <div className="mb-6 flex items-start gap-3 rounded-lg border border-amber-500/40 bg-amber-500/10 p-4">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
          <div>
            <p className="text-sm font-medium text-amber-200">Honesty banner</p>
            <p className="mt-1 text-xs leading-relaxed text-amber-100/80">{AUTO_MINE_HONESTY}</p>
          </div>
        </div>

        <header className="mb-8">
          <div className="mb-2 flex items-center gap-2">
            <Pickaxe className="h-6 w-6 text-violet-400" />
            <h1 className="font-display text-2xl tracking-tight">Auto-Mine Discovery</h1>
          </div>
          <p className="text-sm text-[#8a8494]">
            Discover mineable targets, rate profitability, run 24/7 Tetra-PoW locally.
            Merge dust vacuum flywheel for claim gas.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => void refresh()} disabled={loading}>
              <RefreshCw className={`mr-1 h-3 w-3 ${loading ? "animate-spin" : ""}`} />
              Refresh status
            </Button>
            <Link to="/chipset">
              <Button size="sm" variant="ghost">QaiChipset lab</Button>
            </Link>
          </div>
        </header>

        {status ? (
          <section className="mb-8 space-y-4 rounded-xl border border-[#2a2830] bg-[#0a0a0f]/80 p-5">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-violet-300">
                <Cpu className="h-4 w-4" /> Daemon status
              </h2>
              <Badge variant="outline" className="text-[10px]">{status.mode}</Badge>
            </div>
            <dl className="grid gap-2 text-xs">
              <div className="flex justify-between"><dt className="text-[#8a8494]">Updated</dt><dd>{status.updatedAt}</dd></div>
              <div className="flex justify-between"><dt className="text-[#8a8494]">Iteration</dt><dd>{status.iteration}</dd></div>
              <div className="flex justify-between">
                <dt className="text-[#8a8494]">Best target</dt>
                <dd>{status.discovery?.bestTarget?.label ?? "—"}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#8a8494]">Verdict</dt>
                <dd>{status.discovery?.bestTarget?.verdict ?? "—"}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#8a8494]">Last mined</dt>
                <dd>{status.lastMine?.mined ? `h${status.lastMine.tetraHeight}` : "no"}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#8a8494]">Keyed dust fuel</dt>
                <dd>{status.dustFlywheel?.spendableKeyedEth?.toFixed(8) ?? "0"} ETH</dd>
              </div>
            </dl>
            {status.honestSummary && (
              <p className="text-xs leading-relaxed text-[#a8a4b4]">{status.honestSummary}</p>
            )}
          </section>
        ) : (
          <p className="mb-8 text-sm text-[#8a8494]">
            No status yet. Run <code className="text-violet-300">npm run mine:daemon</code> to generate{" "}
            {AUTO_MINE_STATUS_PATH}.
          </p>
        )}

        {status?.discovery?.targets && (
          <section className="mb-8">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-violet-300">Discovered targets</h2>
            <ul className="space-y-2">
              {status.discovery.targets.map((t) => (
                <li
                  key={t.id}
                  className="flex items-center justify-between rounded-lg border border-[#2a2830] px-3 py-2 text-xs"
                >
                  <span>{t.label}</span>
                  <Badge
                    variant="outline"
                    className={
                      t.verdict === "FAIL_CLOSED"
                        ? "border-red-500/50 text-red-300"
                        : t.verdict === "MINE_24_7"
                          ? "border-emerald-500/50 text-emerald-300"
                          : "border-violet-500/50 text-violet-300"
                    }
                  >
                    {t.verdict}
                  </Badge>
                </li>
              ))}
            </ul>
          </section>
        )}

        {deep && (
          <section className="mb-8">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-violet-300">Deep dust scan</h2>
            <p className="mb-2 text-xs text-[#8a8494]">
              Surfaces: {deep.surfacesProbed?.join(", ") ?? "—"}
            </p>
            <p className="text-xs text-[#a8a4b4]">{deep.honestDeepSummary ?? "Run npm run find:dust:deep"}</p>
          </section>
        )}

        <section className="rounded-xl border border-[#2a2830] bg-[#0a0a0f]/80 p-5">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-violet-300">24/7 runbook</h2>
          <pre className="overflow-x-auto rounded bg-black/40 p-3 text-[10px] leading-relaxed text-emerald-200/90">
{`# Dry-run discovery
npm run mine:discover

# One daemon iteration (dry-run)
npm run mine:daemon

# Live Tetra-PoW + dust flywheel loop
AUTO_MINE_LIVE=1 AUTO_MINE_INTERVAL_MS=300000 npm run mine:daemon

# tmux 24/7 (cloud agent)
tmux new-session -d -s auto-mine \\
  'cd /workspace && AUTO_MINE_LIVE=1 AUTO_MINE_INTERVAL_MS=300000 npm run mine:daemon'`}
          </pre>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
