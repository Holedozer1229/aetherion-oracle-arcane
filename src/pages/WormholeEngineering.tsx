// /wormhole-engineering — Wormhole block hash mainnet lab with honesty banner.
import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, AlertTriangle, Play, Hash } from "lucide-react";
import { PageHead } from "@/components/PageHead";
import GalacticBackground from "@/components/GalacticBackground";
import SiteFooter from "@/components/SiteFooter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AETHERION } from "@/lib/brand";
import { EprWormholeVisualization } from "@/components/sacredGeometry/EprWormholeVisualization";
import {
  WORMHOLE_BLOCK_HONESTY,
  wormholeBlockHashTraceLines,
  wormholeHashMainnetBlock,
  mockBtcGenesisHeader,
  mockEthHeader,
  type WormholeBlockHashReport,
} from "@/lib/qai/wormholeBlockHash";

export const WORMHOLE_ENGINEERING_PATH = "/wormhole-engineering";

function HonestyBanner() {
  return (
    <div
      className="mb-8 rounded-lg border border-amber-500/40 bg-amber-950/30 px-4 py-4"
      data-testid="wormhole-honesty-banner"
    >
      <div className="mb-2 flex items-center gap-2">
        <AlertTriangle className="h-4 w-4 text-amber-400" />
        <span className="text-[10px] uppercase tracking-[0.28em] text-amber-300">Critical honesty</span>
      </div>
      <ul className="space-y-1.5 text-sm text-amber-100/90">
        <li>Ethereum mainnet is PoS since The Merge — no PoW block reward via hashing; validators stake 32 ETH.</li>
        <li>
          Bitcoin mainnet block reward requires finding a hash below target (~10²⁰+ hashes/sec network) — Merkaba/wormhole
          formal lab cannot instant-win this.
        </li>
        <li>
          Wormhole engineering is a formal geometric lab — NOT actual mining infrastructure. No fake tx submissions, no
          simulated block reward claims.
        </li>
        <li>137 ETH and related booty entries are proof-ledger only — not spendable L1 ETH.</li>
      </ul>
    </div>
  );
}

export default function WormholeEngineeringPage() {
  const [report, setReport] = useState<WormholeBlockHashReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runMock = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await wormholeHashMainnetBlock({
        mockEthHeader: mockEthHeader(),
        mockBtcHeader: mockBtcGenesisHeader(),
      });
      setReport(r);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  const runLive = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await wormholeHashMainnetBlock({ live: false });
      setReport(r);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  const trace = report ? wormholeBlockHashTraceLines(report) : null;

  return (
    <div className="relative min-h-screen bg-[#050508] text-[#e8e4dc]">
      <GalacticBackground />
      <PageHead
        title={`Wormhole Engineering · ${AETHERION}`}
        description="Route live mainnet block headers through wormhole pipeline — honest report on why block reward submission cannot succeed."
        path={WORMHOLE_ENGINEERING_PATH}
        ogType="article"
      />

      <main
        className="relative z-10 mx-auto max-w-2xl px-5 py-12 md:py-20"
        data-testid="wormhole-engineering-page"
      >
        <nav className="mb-8 flex items-center gap-1.5 text-xs text-[#8a8494]">
          <Link to="/" className="hover:text-[#e8e4dc]">
            Aetherion
          </Link>
          <ChevronRight className="h-3 w-3" />
          <Link to="/chipset" className="hover:text-[#e8e4dc]">
            QAI Chipset
          </Link>
          <ChevronRight className="h-3 w-3" />
          <span className="text-[#e8e4dc]">Wormhole Engineering</span>
        </nav>

        <header className="mb-10 border-b border-[#2a2438]/80 pb-8">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <Badge
              variant="outline"
              className="border-violet-500/50 text-[9px] uppercase tracking-[0.28em] text-violet-300"
            >
              geometric lab
            </Badge>
            <Badge
              variant="outline"
              className="border-emerald-500/50 text-[9px] uppercase tracking-[0.28em] text-emerald-300"
            >
              fail-closed
            </Badge>
          </div>
          <h1 className="font-serif text-4xl font-light leading-[1.15] text-[#f5f0e6] md:text-5xl">
            Wormhole block hash
          </h1>
          <p className="mt-4 text-[#a8a2b4]">{WORMHOLE_BLOCK_HONESTY}</p>
        </header>

        <HonestyBanner />

        <section className="mb-10" data-testid="wormhole-block-hash-section">
          <div className="mb-6 flex justify-center">
            <EprWormholeVisualization connected className="max-w-md" />
          </div>

          <h2 className="mb-4 flex items-center gap-2 font-serif text-xl text-[#f5f0e6]">
            <Hash className="h-5 w-5 text-violet-400" />
            Wormhole hash mainnet block
          </h2>
          <p className="mb-6 text-sm text-[#a8a2b4]">
            Fetch latest ETH/BTC headers, route through engineerWormhole → Merkaba bitcoin-isomorph → unity anchor C=1=x.
            Compare wormhole-derived hash vs actual block hash. Block reward submit stays fail-closed.
          </p>

          <div className="flex flex-wrap gap-3">
            <Button
              onClick={runLive}
              disabled={loading}
              className="gap-2"
              data-testid="wormhole-run-live-button"
            >
              <Play className="h-4 w-4" />
              {loading ? "Fetching…" : "Hash live mainnet blocks"}
            </Button>
            <Button
              variant="outline"
              onClick={runMock}
              disabled={loading}
              data-testid="wormhole-run-mock-button"
            >
              Run mock (genesis + test ETH)
            </Button>
          </div>

          <p className="mt-3 text-xs text-[#6a6478]">
            CLI: <code className="text-[#a8a2b4]">npm run wormhole:block-reward</code> · Live gate:{" "}
            <code className="text-[#a8a2b4]">WORMHOLE_BLOCK_LIVE=1</code>
          </p>

          {error && (
            <p className="mt-4 text-sm text-red-400" data-testid="wormhole-error">
              {error}
            </p>
          )}

          {report && (
            <div className="mt-8 space-y-6" data-testid="wormhole-report">
              <p className="text-sm text-emerald-300/90">{report.summary}</p>

              {report.eth.fetched && (
                <div className="rounded border border-[#2a2438] bg-[#0a0810]/80 p-4 text-sm">
                  <h3 className="mb-2 text-xs uppercase tracking-wider text-violet-300">Ethereum (PoS)</h3>
                  <dl className="grid gap-1 font-mono text-xs text-[#c8c4d0]">
                    <div>
                      Block h{report.eth.fetched.height}: {report.eth.fetched.blockHash.slice(0, 20)}…
                    </div>
                    <div>Wormhole attestation: {report.eth.comparison?.wormholeAttestationRoot.slice(0, 20)}…</div>
                    <div>Reward: {report.eth.reward?.verdict}</div>
                  </dl>
                </div>
              )}

              {report.btc.fetched && (
                <div className="rounded border border-[#2a2438] bg-[#0a0810]/80 p-4 text-sm">
                  <h3 className="mb-2 text-xs uppercase tracking-wider text-amber-300">Bitcoin (PoW)</h3>
                  <dl className="grid gap-1 font-mono text-xs text-[#c8c4d0]">
                    <div>
                      Block h{report.btc.fetched.height}: {report.btc.fetched.blockHash.slice(0, 20)}…
                    </div>
                    <div>Merkaba match: {report.btc.comparison?.hashesMatch ? "yes ✓" : "no"}</div>
                    <div>Meets difficulty: {report.btc.reward?.meetsDifficulty ? "yes" : "no (expected)"}</div>
                    <div>Reward: {report.btc.reward?.verdict}</div>
                  </dl>
                </div>
              )}

              {trace && (
                <pre
                  className="max-h-96 overflow-auto rounded border border-[#2a2438] bg-black/40 p-4 font-mono text-[10px] leading-relaxed text-[#a8a2b4]"
                  data-testid="wormhole-trace"
                >
                  {trace.join("\n")}
                </pre>
              )}
            </div>
          )}
        </section>

        <section className="mb-10 text-sm text-[#8a8494]">
          <h2 className="mb-3 font-serif text-lg text-[#e8e4dc]">Pipeline</h2>
          <ol className="list-decimal space-y-2 pl-5">
            <li>Fetch latest mainnet block header (ETH via public RPC, BTC via mempool.space)</li>
            <li>engineerWormhole — temporal traversal + Merkaba fold</li>
            <li>Merkaba hash (bitcoin-isomorph) — dual SHA256 for BTC-shaped headers</li>
            <li>Unity anchor C=1=x verification</li>
            <li>Compare wormhole hash vs actual block hash</li>
            <li>attemptBlockRewardSubmit — honest fail-closed (PoS: no path; PoW: target check fails)</li>
          </ol>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
