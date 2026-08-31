import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Sparkles, ScrollText, Coins, ShieldCheck, Radio, Wallet, Zap, AlertTriangle } from "lucide-react";
import { PageHead } from "@/components/PageHead";
import GalacticBackground from "@/components/GalacticBackground";
import SiteFooter from "@/components/SiteFooter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AETHERION } from "@/lib/brand";
import { siteUrl } from "@/lib/site";
import {
  CHRONOLOAN_BTC500_PATH,
  CHRONOLOAN_BTC500_PAGE,
  CHRONOLOAN_BTC500_CERTIFICATE,
  CHRONOLOAN_BTC500_HONESTY,
  type ChronoloanBtc500Evidence,
} from "@/lib/qai/chronoloanBtc500";
import {
  CHRONOLOAN_DISBURSEMENT_RAILS_PATH,
  claimChronoloanLoan,
  type ChronoloanDisbursementRails,
  type DisbursementRailStatus,
} from "@/lib/qai/chronoloanDisbursement";
import { SPECULATION_DISCLAIMER } from "@/lib/retrocausalSeal";
import {
  connectEvmWallet,
  detectWalletName,
  getEvmChainId,
  getInjectedProvider,
  switchOrAddChain,
} from "@/lib/evmWallet";
import { ETHEREUM_MAINNET } from "@/lib/eipConformance";

const TAROT_CARDS = ["The Star", "Wheel of Fortune", "The Sun", "Ace of Pentacles"] as const;

function ConfettiBurst({ active }: { active: boolean }) {
  if (!active) return null;
  const pieces = Array.from({ length: 64 }, (_, i) => ({
    id: i,
    left: `${(i * 13 + 5) % 100}%`,
    delay: `${(i % 14) * 0.04}s`,
    color: ["#f0b429", "#3ecfcf", "#9b6dff", "#f472b6", "#34d399"][i % 5],
    rotate: `${(i * 37) % 360}deg`,
  }));
  return (
    <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden" aria-hidden data-testid="chronoloan-confetti">
      {pieces.map((p) => (
        <span
          key={p.id}
          className="absolute top-0 h-2.5 w-2.5 animate-[confetti-fall_3s_ease-out_forwards] opacity-90"
          style={{
            left: p.left,
            backgroundColor: p.color,
            animationDelay: p.delay,
            transform: `rotate(${p.rotate})`,
          }}
        />
      ))}
    </div>
  );
}

function railBadgeClass(readiness: DisbursementRailStatus["readiness"]): string {
  if (readiness === "ready") return "border-emerald-500/40 text-emerald-300 text-[9px]";
  if (readiness === "partial") return "border-amber-500/40 text-amber-300 text-[9px]";
  return "border-rose-500/40 text-rose-300 text-[9px]";
}

function verdictBadgeClass(verdict: ChronoloanBtc500Evidence["verdict"]): string {
  if (verdict === "EVIDENCE_VERIFIED") return "border-emerald-400/50 text-emerald-200";
  if (verdict === "LOAN_INTENT_SEALED") return "border-amber-400/50 text-amber-200";
  return "border-rose-400/50 text-rose-200";
}

export default function ChronoloanBtc500Page() {
  const [evidence, setEvidence] = useState<ChronoloanBtc500Evidence | null>(null);
  const [rails, setRails] = useState<ChronoloanDisbursementRails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confetti, setConfetti] = useState(false);
  const [ceremonyOpen, setCeremonyOpen] = useState(false);
  const [tarotCard] = useState(() => TAROT_CARDS[Math.floor(Math.random() * TAROT_CARDS.length)]);
  const [walletAddress, setWalletAddress] = useState<string | null>(null);
  const [walletBusy, setWalletBusy] = useState(false);
  const [broadcastTxHash, setBroadcastTxHash] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const fireBroadcastConfetti = useCallback(() => {
    setConfetti(true);
    setTimeout(() => setConfetti(false), 4000);
  }, []);

  const loadEvidence = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [evRes, railsRes] = await Promise.all([
        fetch(`${CHRONOLOAN_BTC500_PATH}?t=${Date.now()}`),
        fetch(`${CHRONOLOAN_DISBURSEMENT_RAILS_PATH}?t=${Date.now()}`),
      ]);
      if (!evRes.ok) throw new Error(`${evRes.status}`);
      const json = (await evRes.json()) as ChronoloanBtc500Evidence;
      setEvidence(json);
      if (railsRes.ok) {
        const railsJson = (await railsRes.json()) as ChronoloanDisbursementRails;
        setRails(railsJson);
        if (railsJson.attestationBroadcast.txHash) {
          setBroadcastTxHash(railsJson.attestationBroadcast.txHash);
        }
      }
      if (json.verdict === "EVIDENCE_VERIFIED" || json.verdict === "LOAN_INTENT_SEALED") {
        setCeremonyOpen(true);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load evidence");
    } finally {
      setLoading(false);
    }
  }, []);

  const connectWallet = useCallback(async () => {
    setWalletBusy(true);
    setActionError(null);
    try {
      await switchOrAddChain(ETHEREUM_MAINNET);
      const addr = await connectEvmWallet();
      setWalletAddress(addr);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Wallet connect failed");
    } finally {
      setWalletBusy(false);
    }
  }, []);

  const broadcastAttestation = useCallback(async () => {
    if (!evidence || !rails) return;
    const eth = getInjectedProvider();
    if (!eth) {
      setActionError("No wallet — install MetaMask or Rainbow.");
      return;
    }
    setWalletBusy(true);
    setActionError(null);
    try {
      await switchOrAddChain(ETHEREUM_MAINNET);
      const chainId = await getEvmChainId();
      if (chainId !== 1) throw new Error("Switch to Ethereum mainnet (chain 1).");
      const addr = walletAddress ?? (await connectEvmWallet());
      setWalletAddress(addr);

      const registry = rails.attestationBroadcast.registry;
      if (!registry) throw new Error("Registry address not predicted — run npm run chronoloan:disburse");

      const calldata = rails.attestationBroadcast.calldata;
      const hash = (await eth.request({
        method: "eth_sendTransaction",
        params: [
          {
            from: addr,
            to: registry,
            data: calldata,
            value: "0x0",
          },
        ],
      })) as string;

      setBroadcastTxHash(hash);
      fireBroadcastConfetti();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Broadcast failed");
    } finally {
      setWalletBusy(false);
    }
  }, [evidence, rails, walletAddress, fireBroadcastConfetti]);

  const claimLoan = useCallback(async () => {
    if (!evidence || !rails) return;
    const result = claimChronoloanLoan({ evidence, rails });
    if (!result.ok || !result.calldata) {
      setActionError(result.blockers.join(" "));
      return;
    }
    const eth = getInjectedProvider();
    if (!eth) {
      setActionError("No wallet — install MetaMask or Rainbow.");
      return;
    }
    setWalletBusy(true);
    setActionError(null);
    try {
      await switchOrAddChain(ETHEREUM_MAINNET);
      const addr = walletAddress ?? (await connectEvmWallet());
      setWalletAddress(addr);
      const registry = rails.claimLoan.registry;
      if (!registry) throw new Error("Registry not available.");

      await eth.request({
        method: "eth_sendTransaction",
        params: [
          {
            from: addr,
            to: registry,
            data: result.calldata,
            value: "0x0",
          },
        ],
      });
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Claim failed");
    } finally {
      setWalletBusy(false);
    }
  }, [evidence, rails, walletAddress]);

  useEffect(() => {
    void loadEvidence();
  }, [loadEvidence]);

  return (
    <div className="relative min-h-screen text-foreground">
      <ConfettiBurst active={confetti} />
      <GalacticBackground />
      <PageHead
        title={`Chronoloan 500 BTC Evidence · ${AETHERION}`}
        description="Verified attestation bundle for 500 BTC Chronoloan intent — honest that BTC is NOT disbursed until L1 rails."
        path={CHRONOLOAN_BTC500_PAGE}
        ogType="website"
        jsonLd={[
          {
            "@context": "https://schema.org",
            "@type": "WebPage",
            name: "Chronoloan 500 BTC Evidence",
            url: siteUrl(CHRONOLOAN_BTC500_PAGE),
          },
        ]}
      />

      <main className="relative z-10 mx-auto max-w-2xl px-5 py-12 md:py-20" data-testid="chronoloan-btc500-page">
        <nav className="mb-6 flex items-center gap-1.5 text-xs text-muted-foreground">
          <Link to="/" className="hover:text-foreground">
            Aetherion
          </Link>
          <ChevronRight className="h-3 w-3" />
          <Link to="/caduceus/speculative" className="hover:text-foreground">
            Speculative
          </Link>
          <ChevronRight className="h-3 w-3" />
          <span className="text-foreground">Chronoloan 500 BTC</span>
        </nav>

        {ceremonyOpen && evidence && (
          <div
            className="mb-8 animate-in fade-in slide-in-from-top-4 rounded-xl border border-amber-400/40 bg-gradient-to-br from-amber-950/40 via-violet-950/30 to-black/50 p-6 text-center shadow-[0_0_60px_rgba(240,180,41,0.15)]"
            data-testid="loan-sealed-ceremony"
          >
            <p className="font-mono text-[10px] uppercase tracking-[0.35em] text-amber-300/80">Caduceus Tarot · Loan Sealed</p>
            <Sparkles className="mx-auto mt-3 h-8 w-8 text-amber-400 animate-pulse" />
            <h2 className="mt-3 font-display text-2xl text-amber-50">500 BTC Chronoloan Evidence Sealed</h2>
            <p className="mt-2 font-serif italic text-muted-foreground">Tarot draw: {tarotCard} — windfall moment, intent bound</p>
            <p className="mt-4 font-mono text-xs text-emerald-300/90">{evidence.verdict}</p>
            <p className="mt-2 text-sm text-muted-foreground">
              Verified evidence cross-refs sealed. <strong className="text-amber-200">500 BTC is NOT in your wallet</strong> — disbursement
              requires real L1/BTC rails.
            </p>
          </div>
        )}

        <header className="mb-8 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className={evidence ? verdictBadgeClass(evidence.verdict) : "border-muted"}>
              {evidence?.verdict ?? "LOADING"}
            </Badge>
            <Badge variant="outline" className="border-violet-500/40 text-[9px] uppercase tracking-[0.2em] text-violet-300">
              attestation
            </Badge>
            <Badge variant="outline" className="border-rose-500/40 text-[9px] uppercase tracking-[0.2em] text-rose-300">
              not disbursed
            </Badge>
          </div>
          <h1 className="font-display text-3xl md:text-4xl tracking-tight text-amber-50">
            Chronoloan 500 BTC Evidence Bundle
          </h1>
          <p className="text-muted-foreground font-serif leading-relaxed">{CHRONOLOAN_BTC500_HONESTY}</p>
          <p className="font-mono text-[10px] text-muted-foreground/80">{SPECULATION_DISCLAIMER}</p>
        </header>

        {loading && <p className="text-sm text-muted-foreground">Loading evidence…</p>}
        {error && (
          <div className="rounded-lg border border-rose-500/30 bg-rose-950/20 p-4 text-sm">
            <p>{error}</p>
            <p className="mt-2 font-mono text-xs text-muted-foreground">Run: npm run chronoloan:btc500</p>
          </div>
        )}

        {evidence && (
          <div className="space-y-6">
            <section className="rounded-xl border border-amber-400/25 bg-black/35 p-5">
              <div className="flex items-center gap-2 text-amber-200">
                <Coins className="h-5 w-5" />
                <h2 className="font-mono text-xs uppercase tracking-[0.2em]">Loan terms (intent only)</h2>
              </div>
              <p className="mt-3 font-display text-4xl text-cyan-300">{evidence.loanTerms.nominalBtc} BTC</p>
              <dl className="mt-4 grid gap-2 font-mono text-xs">
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">Lender</dt>
                  <dd>{evidence.loanTerms.lenderLabel}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">Collateral</dt>
                  <dd>{evidence.loanTerms.collateralEth} ETH proof-ledger</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">Spendable</dt>
                  <dd className="text-rose-300">{String(evidence.loanTerms.spendable)}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">Disbursed</dt>
                  <dd className="text-rose-300">{String(evidence.loanTerms.disbursed)}</dd>
                </div>
              </dl>
            </section>

            <section className="rounded-xl border border-cyan-400/25 bg-black/35 p-5" data-testid="disbursement-rails-panel">
              <div className="flex items-center gap-2 text-cyan-200">
                <Radio className="h-5 w-5" />
                <h2 className="font-mono text-xs uppercase tracking-[0.2em]">Disbursement rails</h2>
                {rails && (
                  <Badge variant="outline" className="ml-auto border-cyan-500/40 text-[9px] text-cyan-300">
                    {rails.verdict}
                  </Badge>
                )}
              </div>
              {!rails && (
                <p className="mt-3 text-sm text-muted-foreground">
                  Run <code className="font-mono text-xs">npm run chronoloan:disburse</code> to build rails artifact.
                </p>
              )}
              {rails && (
                <div className="mt-4 space-y-4">
                  <ul className="space-y-2">
                    {rails.rails.map((rail) => (
                      <li key={rail.id} className="flex gap-3 text-sm">
                        <Badge variant="outline" className={railBadgeClass(rail.readiness)}>
                          {rail.readiness}
                        </Badge>
                        <div>
                          <p className="font-medium">{rail.label}</p>
                          <p className="text-xs text-muted-foreground">{rail.detail}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                  <p className="font-mono text-[10px] text-muted-foreground">{rails.honestSummary}</p>
                  {broadcastTxHash && (
                    <p className="font-mono text-[11px] break-all text-emerald-300" data-testid="attestation-tx-hash">
                      Attestation tx: {broadcastTxHash}
                    </p>
                  )}
                  {rails.attestationBroadcast.signedTx && !broadcastTxHash && (
                    <p className="text-xs text-amber-300/90">
                      Mempool-ready signed tx in artifact — operator unfunded for live broadcast.
                    </p>
                  )}
                </div>
              )}
            </section>

            <section className="rounded-xl border border-violet-400/30 bg-black/40 p-5" data-testid="wallet-actions">
              <div className="flex items-center gap-2 text-violet-200">
                <Wallet className="h-5 w-5" />
                <h2 className="font-mono text-xs uppercase tracking-[0.2em]">Broadcast & claim</h2>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                {walletAddress
                  ? `Connected: ${walletAddress.slice(0, 8)}…${walletAddress.slice(-6)} · ${detectWalletName(getInjectedProvider())}`
                  : "Connect wallet on Ethereum mainnet to broadcast attestation or claim loan."}
              </p>
              {actionError && (
                <div className="mt-3 flex gap-2 rounded-lg border border-rose-500/30 bg-rose-950/20 p-3 text-xs text-rose-200">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>{actionError}</span>
                </div>
              )}
              <div className="mt-4 flex flex-wrap gap-3">
                {!walletAddress && (
                  <Button variant="outline" disabled={walletBusy} onClick={() => void connectWallet()} data-testid="connect-wallet">
                    <Wallet className="mr-2 h-4 w-4" />
                    Connect wallet
                  </Button>
                )}
                <Button
                  variant="default"
                  className="bg-cyan-700 hover:bg-cyan-600"
                  disabled={walletBusy || !rails || evidence.verdict !== "EVIDENCE_VERIFIED"}
                  onClick={() => void broadcastAttestation()}
                  data-testid="broadcast-attestation"
                >
                  <Zap className="mr-2 h-4 w-4" />
                  Broadcast attestation
                </Button>
                <Button
                  variant="outline"
                  disabled={walletBusy || !rails?.claimPreconditions.canClaimLoan}
                  onClick={() => void claimLoan()}
                  data-testid="claim-loan"
                >
                  Claim loan
                </Button>
              </div>
              {rails && !rails.claimPreconditions.canClaimLoan && (
                <ul className="mt-3 space-y-1 text-[10px] text-muted-foreground">
                  {rails.claimPreconditions.blockers.slice(0, 4).map((b) => (
                    <li key={b}>⊘ {b}</li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-xl border border-violet-400/20 bg-black/30 p-5">
              <div className="flex items-center gap-2 text-violet-200">
                <ShieldCheck className="h-5 w-5" />
                <h2 className="font-mono text-xs uppercase tracking-[0.2em]">Cryptographic bundle</h2>
              </div>
              <dl className="mt-4 space-y-3 font-mono text-[11px] break-all">
                <div>
                  <dt className="text-muted-foreground">Attestation root</dt>
                  <dd className="text-amber-100">{evidence.attestationRoot}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Merkle root</dt>
                  <dd>{evidence.loanCommitmentMerkleRoot}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">stateSig</dt>
                  <dd>{evidence.cryptographicBundle.stateSig}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">BIP-340 commitment</dt>
                  <dd>{evidence.cryptographicBundle.bip340.commitment}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Guardian quorum</dt>
                  <dd>{evidence.cryptographicBundle.guardianQuorum.met ? "met (internal)" : "not met"}</dd>
                </div>
              </dl>
            </section>

            <section className="rounded-xl border border-emerald-400/20 bg-black/30 p-5">
              <h2 className="font-mono text-xs uppercase tracking-[0.2em] text-emerald-200">Verification checklist</h2>
              <ul className="mt-4 space-y-2">
                {evidence.verificationChecklist.map((item) => (
                  <li key={item.id} className="flex gap-3 text-sm">
                    <Badge
                      variant="outline"
                      className={
                        item.status === "verified"
                          ? "shrink-0 border-emerald-500/40 text-emerald-300 text-[9px]"
                          : item.status === "intent"
                            ? "shrink-0 border-amber-500/40 text-amber-300 text-[9px]"
                            : "shrink-0 border-rose-500/40 text-rose-300 text-[9px]"
                      }
                    >
                      {item.status}
                    </Badge>
                    <div>
                      <p className="font-medium">{item.label}</p>
                      <p className="text-xs text-muted-foreground">{item.detail}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            <p className="text-sm text-muted-foreground">{evidence.honestSummary}</p>

            <div className="flex flex-wrap gap-3">
              <Button asChild variant="default" className="bg-amber-600 hover:bg-amber-500">
                <a href={CHRONOLOAN_BTC500_CERTIFICATE} target="_blank" rel="noreferrer">
                  <ScrollText className="mr-2 h-4 w-4" />
                  Print certificate
                </a>
              </Button>
              <Button asChild variant="outline">
                <Link to="/caduceus/speculative">Retrocausal Seal</Link>
              </Button>
              <Button asChild variant="outline">
                <Link to="/chipset">Chipset lab</Link>
              </Button>
            </div>
          </div>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
