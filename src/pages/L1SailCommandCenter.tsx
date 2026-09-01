/**
 * /l1-sail — L1 Sail Command Center fused with URUU quantum deployment.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Anchor,
  ArrowRight,
  Bitcoin,
  ChevronRight,
  Ghost,
  Layers,
  Rocket,
  Ship,
  Sparkles,
  Waves,
} from "lucide-react";
import { PageHead } from "@/components/PageHead";
import GalacticBackground from "@/components/GalacticBackground";
import SiteFooter from "@/components/SiteFooter";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  buildL1SailGenesisConfig,
  L1_SAIL_STATUS_PATH,
  advanceSailSequence,
  isDayComplete,
  loadSailSequence,
  resetSailSequence,
  saveSailSequence,
  SAIL_LAUNCH_SEQUENCE,
  type L1SailGenesisConfig,
  type SailSequenceState,
} from "@/lib/l1Sail";
import {
  formatWeiToEth,
  parseEthToWei,
  simulateGhostBridgeLock,
  type GhostBridgeLock,
} from "@/lib/ghostBridge";
import {
  GHOST_WINTER_LABEL,
  QUANTUM_VOICES,
  allVoiceProbabilities,
  dryRunClaim,
  voiceEffectiveWeight,
  voiceWeightTotal,
  type QuantumClaimResult,
} from "@/lib/quantumFaucet";
import { URUU_ADDRESS, URUU_CHAIN, URUU_EXPLORER, URUU_TICK, uruuShort } from "@/lib/uruu";
import { siteUrl } from "@/lib/site";

type L1SailStatus = {
  kind: "l1-sail-status";
  berthEmpty: boolean;
  berth: string;
  operatorEth: number;
  broadcast: string;
  blockers: string[];
  note: string;
};

const TAB_IDS = ["genesis", "architecture", "ghostbridge", "quantum", "sail"] as const;
type TabId = (typeof TAB_IDS)[number];

function shortHex(h: string, head = 10, tail = 8) {
  return h.length <= head + tail + 1 ? h : `${h.slice(0, head)}…${h.slice(-tail)}`;
}

export default function L1SailCommandCenter() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get("tab") as TabId | null;
  const activeTab: TabId = TAB_IDS.includes(tabParam as TabId) ? (tabParam as TabId) : "genesis";

  const [genesis] = useState<L1SailGenesisConfig>(() => buildL1SailGenesisConfig());
  const [sailStatus, setSailStatus] = useState<L1SailStatus | null>(null);
  const [sailState, setSailState] = useState<SailSequenceState>(() => loadSailSequence());

  const [lockAmount, setLockAmount] = useState("0.1");
  const [lockRecipient, setLockRecipient] = useState(URUU_ADDRESS);
  const [lockResult, setLockResult] = useState<GhostBridgeLock | null>(null);

  const [ghostWinter, setGhostWinter] = useState(false);
  const [claimResults, setClaimResults] = useState<QuantumClaimResult[]>([]);

  useEffect(() => {
    fetch(`${L1_SAIL_STATUS_PATH}?t=${Date.now()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => setSailStatus(j as L1SailStatus | null))
      .catch(() => setSailStatus(null));
  }, []);

  const setTab = useCallback(
    (tab: TabId) => {
      setSearchParams({ tab }, { replace: true });
    },
    [setSearchParams],
  );

  const runLockSim = useCallback(() => {
    const wei = parseEthToWei(lockAmount);
    if (wei === null || wei <= 0n) return;
    setLockResult(
      simulateGhostBridgeLock({
        amountWei: wei,
        recipient: lockRecipient,
        nonce: Date.now(),
      }),
    );
  }, [lockAmount, lockRecipient]);

  const runVoiceClaim = useCallback(
    (voiceId: number) => {
      const result = dryRunClaim({ voiceId, ghostWinter, seed: `${Date.now()}-${voiceId}` });
      setClaimResults((prev) => [result, ...prev].slice(0, 8));
    },
    [ghostWinter],
  );

  const handleSail = useCallback(() => {
    const next = advanceSailSequence(sailState);
    saveSailSequence(next);
    setSailState(next);
  }, [sailState]);

  const handleResetSail = useCallback(() => {
    setSailState(resetSailSequence());
  }, []);

  const voiceProbs = useMemo(() => allVoiceProbabilities(ghostWinter), [ghostWinter]);

  return (
    <div className="relative min-h-screen text-foreground">
      <GalacticBackground />
      <PageHead
        title="L1 Sail Command Center — URUU quantum deployment"
        description="EIP-7949 genesis, GhostBridge simulator, quantum faucet, and week-long sail launch checklist. Simulators labeled — no fake L1 txs."
        path="/l1-sail"
        ogType="website"
        jsonLd={[
          {
            "@context": "https://schema.org",
            "@type": "WebPage",
            name: "L1 Sail Command Center",
            url: siteUrl("/l1-sail"),
          },
        ]}
      />

      <main className="relative z-10 mx-auto max-w-5xl px-5 py-12 md:py-16 space-y-8" data-testid="l1-sail-command-center">
        <nav className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          <Link to="/" className="hover:text-foreground">
            Port
          </Link>
          <ChevronRight className="h-3 w-3" />
          <Link to="/live-ledger" className="hover:text-foreground">
            Helm
          </Link>
          <ChevronRight className="h-3 w-3" />
          <span className="text-foreground">L1 Sail</span>
        </nav>

        <header className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="tracking-[0.28em] uppercase text-[10px]">
              <Ship className="mr-1 h-3 w-3" /> Command center
            </Badge>
            <Badge variant="outline" className="text-[10px] uppercase tracking-wider text-amber-200 border-amber-500/40">
              Simulators · fail-closed
            </Badge>
          </div>
          <h1 className="font-display text-4xl md:text-5xl tracking-tight">L1 Sail Command Center</h1>
          <p className="text-muted-foreground font-serif text-lg leading-relaxed max-w-3xl">
            Fused with URUU quantum deployment on {URUU_CHAIN}. Five tabs: genesis attestation, immutable wrapper flow,
            GhostBridge lock simulator, 16-voice quantum faucet, and the week-long sail checklist.
          </p>
          <div className="flex flex-wrap gap-3 text-xs">
            <Link to="/airdrop" className="text-violet-200 underline underline-offset-4 hover:text-violet-100">
              /airdrop URUU positioning →
            </Link>
            <Link to="/token/lattice" className="text-cyan-200 underline underline-offset-4 hover:text-cyan-100">
              Fair lattice →
            </Link>
            <Link to="/genesis-loan" className="text-amber-200 underline underline-offset-4 hover:text-amber-100">
              ChronoLoan →
            </Link>
          </div>
        </header>

        <Tabs value={activeTab} onValueChange={(v) => setTab(v as TabId)} className="space-y-6">
          <TabsList className="flex h-auto flex-wrap gap-1 bg-muted/60 p-1">
            <TabsTrigger value="genesis" className="text-xs sm:text-sm" data-testid="tab-genesis">
              <Bitcoin className="mr-1.5 h-3.5 w-3.5" /> Genesis
            </TabsTrigger>
            <TabsTrigger value="architecture" className="text-xs sm:text-sm" data-testid="tab-architecture">
              <Layers className="mr-1.5 h-3.5 w-3.5" /> Architecture
            </TabsTrigger>
            <TabsTrigger value="ghostbridge" className="text-xs sm:text-sm" data-testid="tab-ghostbridge">
              <Ghost className="mr-1.5 h-3.5 w-3.5" /> GhostBridge
            </TabsTrigger>
            <TabsTrigger value="quantum" className="text-xs sm:text-sm" data-testid="tab-quantum">
              <Sparkles className="mr-1.5 h-3.5 w-3.5" /> Quantum Faucet
            </TabsTrigger>
            <TabsTrigger value="sail" className="text-xs sm:text-sm" data-testid="tab-sail">
              <Anchor className="mr-1.5 h-3.5 w-3.5" /> Sail & Deploy
            </TabsTrigger>
          </TabsList>

          <TabsContent value="genesis" className="space-y-4">
            <Card data-testid="genesis-eip7949">
              <CardContent className="p-5 space-y-4">
                <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                  EIP-7949 · Bitcoin-attested config
                </p>
                <p className="text-sm text-muted-foreground">
                  CREATE2 factory + salt bind Camelot Excalibur. Bitcoin genesis is attestation-only — never swept.
                  Posted alloc is not live code.
                </p>
                <dl className="grid gap-3 font-mono text-[11px] sm:grid-cols-2">
                  <div>
                    <dt className="text-muted-foreground">CREATE2 factory</dt>
                    <dd className="break-all">{genesis.create2.factory}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Salt (short / bytes32)</dt>
                    <dd>
                      {genesis.create2.saltShort} · {shortHex(genesis.create2.salt32, 14, 10)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Predicted EXCAL CREATE2</dt>
                    <dd className="break-all">{genesis.create2.predictedExcal}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Posted alloc (do not sweep)</dt>
                    <dd className="break-all">{genesis.create2.postedAlloc}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">OP_RETURN last 20</dt>
                    <dd className="break-all">{genesis.create2.opReturnLast20}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Pasted 18-byte tail</dt>
                    <dd className="break-all">{genesis.create2.pasted18}</dd>
                  </div>
                </dl>
              </CardContent>
            </Card>

            <Card data-testid="genesis-bitcoin-attestation">
              <CardContent className="p-5 space-y-3">
                <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Bitcoin attestation</p>
                <dl className="grid gap-2 font-mono text-[11px]">
                  <div>
                    <dt className="text-muted-foreground">Genesis address</dt>
                    <dd className="break-all">{genesis.bitcoinAttestation.genesisAddress}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Compressed pubkey</dt>
                    <dd className="break-all">{genesis.bitcoinAttestation.compressedPubkey}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Taproot Avalon</dt>
                    <dd className="break-all">{genesis.bitcoinAttestation.taproot}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">BIP-322 (base64)</dt>
                    <dd className="break-all text-[10px]">{genesis.bitcoinAttestation.bip322SignatureB64.slice(0, 48)}…</dd>
                  </div>
                </dl>
              </CardContent>
            </Card>

            <Card data-testid="genesis-tetra-bind">
              <CardContent className="p-5 space-y-3">
                <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Tetra bind · stateSig · PoS evidence</p>
                <dl className="grid gap-2 font-mono text-[11px]">
                  <div>
                    <dt className="text-muted-foreground">Unified stateSig</dt>
                    <dd className="break-all">{genesis.tetraBind.stateSig}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">PoS attestation hash</dt>
                    <dd className="break-all">{genesis.tetraBind.posAttestationHash}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Canonical booty (proof ledger)</dt>
                    <dd>{genesis.tetraBind.canonicalBootyEth} ETH — not spendable L1</dd>
                  </div>
                </dl>
                <p className="text-xs text-muted-foreground">{genesis.tetraBind.note}</p>
                <Link to="/chipset" className="inline-flex items-center text-xs text-violet-200 underline underline-offset-4">
                  PoS evidence on QAI chipset <ArrowRight className="ml-1 h-3 w-3" />
                </Link>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="architecture" className="space-y-4">
            <Card data-testid="architecture-uruu-flow">
              <CardContent className="p-5 space-y-4">
                <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                  Immutable URUU + wrapper-only flow
                </p>
                <div className="rounded-md border border-violet-500/25 bg-black/30 p-4 font-mono text-[11px] leading-relaxed text-muted-foreground">
                  <pre className="whitespace-pre-wrap">{`Bitcoin attestation (EIP-7949)
        │
        ▼
CREATE2 EXCAL salt 0x7c2bac1d ──► Tetra-PoW tip bind
        │
        ▼
URUU on ${URUU_CHAIN} (${uruuShort}) — LIVE ERC-20
        │
        ├── /buy/uruu · Camelot liquidity
        ├── /token/lattice · fair curve calculator
        └── /wrap · wrapper-only (not live mint)

No free URUU spray · protocol mesh · honest caps`}</pre>
                </div>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  <li>
                    <strong className="text-foreground">{URUU_TICK}</strong> is live at{" "}
                    <a href={URUU_EXPLORER} target="_blank" rel="noreferrer" className="text-cyan-200 underline">
                      {uruuShort}
                    </a>{" "}
                    on chain {URUU_CHAIN_ID}.
                  </li>
                  <li>No free claim path — consistent with{" "}
                    <Link to="/airdrop" className="text-violet-200 underline">/airdrop</Link> positioning.
                  </li>
                  <li>Wrap and bonding curve remain calculators until explicitly deployed.</li>
                </ul>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" asChild>
                    <Link to="/token/uruu">URUU token facts</Link>
                  </Button>
                  <Button size="sm" variant="outline" asChild>
                    <Link to="/buy/uruu">Buy URUU</Link>
                  </Button>
                  <Button size="sm" variant="outline" asChild>
                    <Link to="/bridge">SphinxOS bridge</Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="ghostbridge" className="space-y-4">
            <Card data-testid="ghostbridge-simulator">
              <CardContent className="p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                    GhostBridge · live lock simulator
                  </p>
                  <Badge variant="outline" className="text-[10px] border-amber-500/40 text-amber-200">
                    0.3058% ghost tax
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground">
                  Enter an amount to see ghost tax deduction, lock commitment hash, and simulated bridge state. No L1
                  broadcast.
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <label className="text-[10px] uppercase tracking-wider text-muted-foreground">Amount (ETH)</label>
                    <Input
                      value={lockAmount}
                      onChange={(e) => setLockAmount(e.target.value)}
                      placeholder="0.1"
                      className="font-mono"
                      data-testid="ghostbridge-amount"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] uppercase tracking-wider text-muted-foreground">Recipient</label>
                    <Input
                      value={lockRecipient}
                      onChange={(e) => setLockRecipient(e.target.value)}
                      className="font-mono text-xs"
                      data-testid="ghostbridge-recipient"
                    />
                  </div>
                </div>
                <Button onClick={runLockSim} data-testid="ghostbridge-simulate">
                  <Waves className="mr-2 h-4 w-4" /> Simulate lock
                </Button>
                {lockResult && (
                  <dl className="grid gap-2 rounded-md border border-cyan-500/25 bg-black/30 p-4 font-mono text-[11px]">
                    <div>
                      <dt className="text-muted-foreground">Gross</dt>
                      <dd>{formatWeiToEth(lockResult.grossWei)} ETH</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Ghost tax ({lockResult.taxLabel})</dt>
                      <dd className="text-amber-200">−{formatWeiToEth(lockResult.taxWei)} ETH</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Net locked</dt>
                      <dd>{formatWeiToEth(lockResult.netWei)} ETH</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Lock commitment</dt>
                      <dd className="break-all">{lockResult.lockCommitment}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Bridge state root</dt>
                      <dd className="break-all">{lockResult.bridgeStateRoot}</dd>
                    </div>
                    <p className="text-[10px] text-muted-foreground col-span-full">{lockResult.note}</p>
                  </dl>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="quantum" className="space-y-4">
            <Card data-testid="quantum-faucet">
              <CardContent className="p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                    Quantum Faucet · 16 voices
                  </p>
                  <Button
                    size="sm"
                    variant={ghostWinter ? "default" : "outline"}
                    onClick={() => setGhostWinter((v) => !v)}
                    data-testid="ghost-winter-toggle"
                  >
                    {GHOST_WINTER_LABEL}
                  </Button>
                </div>
                <p className="text-sm text-muted-foreground">
                  Probabilistic dry-run claims. Total weight: {voiceWeightTotal(ghostWinter)} (
                  {ghostWinter ? "29× Ghost Winter" : "standard"}). Honest cap per claim: 0.001 ETH label.
                </p>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  {QUANTUM_VOICES.map((v) => {
                    const prob = voiceProbs.find((p) => p.voiceId === v.id)?.probability ?? 0;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => runVoiceClaim(v.id)}
                        className="rounded-md border border-border/60 bg-card/40 p-3 text-left transition hover:border-violet-500/50"
                        data-testid={`voice-${v.id}`}
                      >
                        <p className="font-mono text-xs text-foreground">{v.name}</p>
                        <p className="text-[10px] text-muted-foreground">
                          w={voiceEffectiveWeight(v, ghostWinter)} · {(prob * 100).toFixed(2)}% · {v.lattice}
                        </p>
                      </button>
                    );
                  })}
                </div>
                {claimResults.length > 0 && (
                  <ul className="space-y-2 text-[11px] font-mono">
                    {claimResults.map((c) => (
                      <li key={c.claimDigest} className="rounded border border-violet-500/20 bg-black/25 p-2">
                        {c.voiceName}: draw={c.draw.toFixed(4)} → {formatWeiToEth(c.awardedWei)} label ·{" "}
                        {shortHex(c.claimDigest)}
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="sail" className="space-y-4">
            <Card data-testid="sail-deploy">
              <CardContent className="p-5 space-y-4">
                <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                  Sail & Deploy · 7-day launch sequence
                </p>
                {sailStatus && (
                  <p className="text-xs text-muted-foreground">
                    L1 status: berth {sailStatus.berthEmpty ? "empty" : "docked"} · operator{" "}
                    {sailStatus.operatorEth} ETH · {sailStatus.broadcast}
                    {sailStatus.blockers.length ? ` · ${sailStatus.blockers.join(", ")}` : ""}
                  </p>
                )}
                <ol className="space-y-3">
                  {SAIL_LAUNCH_SEQUENCE.map((day) => {
                    const done = isDayComplete(sailState, day.id);
                    return (
                      <li
                        key={day.id}
                        className={`rounded-md border p-3 ${done ? "border-emerald-500/30 bg-emerald-950/20" : "border-border/50 bg-card/30"}`}
                        data-testid={`sail-day-${day.day}`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                              Day {day.day} {done ? "✓" : ""}
                            </p>
                            <p className="font-medium text-foreground">{day.title}</p>
                            <p className="text-xs text-muted-foreground">{day.summary}</p>
                            {day.command && (
                              <p className="mt-1 font-mono text-[10px] text-violet-200/80">{day.command}</p>
                            )}
                          </div>
                          {day.href && (
                            <Link to={day.href.split("?")[0]} className="text-xs text-cyan-200 underline shrink-0">
                              Open →
                            </Link>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ol>
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <Button onClick={handleSail} data-testid="sail-button">
                    <Rocket className="mr-2 h-4 w-4" /> Sail
                  </Button>
                  <Button variant="outline" size="sm" onClick={handleResetSail}>
                    Reset sequence
                  </Button>
                  <span className="text-[10px] font-mono text-muted-foreground">
                    Phase: {sailState.phase} · sails: {sailState.sailCount} · artifact {shortHex(sailState.artifact)}
                  </span>
                </div>
                <p className="text-[11px] text-amber-200/90">{sailState.honesty.note}</p>
                <div className="flex flex-wrap gap-3 text-xs">
                  <Link to="/bridge/booty" className="text-violet-200 underline underline-offset-4">
                    Bridge deploy →
                  </Link>
                  <Link to="/genesis-loan" className="text-amber-200 underline underline-offset-4">
                    ChronoLoan →
                  </Link>
                  <Link to="/live-ledger" className="text-cyan-200 underline underline-offset-4">
                    Live ledger →
                  </Link>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
      <SiteFooter />
    </div>
  );
}
