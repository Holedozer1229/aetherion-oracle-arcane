// /caduceus/speculative/er-epr-experiment — Cheap ER=EPR P2P wormhole lab ($0).
import { useCallback, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Download, Play, Radio, ShieldAlert } from "lucide-react";
import { PageHead } from "@/components/PageHead";
import GalacticBackground from "@/components/GalacticBackground";
import SiteFooter from "@/components/SiteFooter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { AETHERION } from "@/lib/brand";
import { siteUrl } from "@/lib/site";
import { SPECULATION_DISCLAIMER } from "@/lib/retrocausalSeal";
import { UNITY_FIELD_EQUATION } from "@/lib/qai/unityField";
import {
  erEprExperimentReport,
  erEprExperimentTraceLines,
  erEprP2pHonestyRails,
  EXPERIMENT_COST_DISPLAY,
  type ErEprP2pEvidence,
} from "@/lib/qai/erEprP2pExperiment";
import {
  buildPhysicsClaimAttestation,
  evaluatePhysicsClaimBroadcast,
  PHYSICS_CLAIM_DISCLAIMER,
  type PhysicsClaimAttestation,
  type PhysicsClaimBroadcast,
} from "@/lib/qai/mainnetPhysicsClaim";
import { SOLANA_DERIVED_EVM } from "@/lib/liveMainnetLedger";

export const ER_EPR_EXPERIMENT_PATH = "/caduceus/speculative/er-epr-experiment";

function HonestBadge() {
  return (
    <Badge
      variant="outline"
      className="border-emerald-500/50 text-[9px] uppercase tracking-[0.28em] text-emerald-300"
    >
      honest lab
    </Badge>
  );
}

function SpecBadge() {
  return (
    <Badge
      variant="outline"
      className="border-violet-500/50 text-[9px] uppercase tracking-[0.28em] text-violet-300"
    >
      speculation
    </Badge>
  );
}

function ChecklistRow({ label, passed }: { label: string; passed: boolean }) {
  return (
    <div
      className={`flex items-start justify-between gap-3 rounded border px-3 py-2 font-mono text-[11px] ${
        passed
          ? "border-emerald-900/50 bg-emerald-950/20 text-emerald-200"
          : "border-red-900/50 bg-red-950/20 text-red-200"
      }`}
      data-testid={`checklist-${label.slice(0, 8)}`}
    >
      <span>{label}</span>
      <span className="shrink-0 uppercase tracking-wider">{passed ? "PASS" : "FAIL"}</span>
    </div>
  );
}

export default function ErEprExperimentPage() {
  const [seed, setSeed] = useState("caduceus-er-epr-p2p");
  const [trace, setTrace] = useState<string[] | null>(null);
  const [report, setReport] = useState<ErEprP2pEvidence | null>(null);
  const [physicsClaim, setPhysicsClaim] = useState<PhysicsClaimAttestation | null>(null);
  const [physicsBroadcast, setPhysicsBroadcast] = useState<PhysicsClaimBroadcast | null>(null);

  const rails = useMemo(() => erEprP2pHonestyRails(), []);

  const run = useCallback(() => {
    const s = seed.trim() || "caduceus-er-epr-p2p";
    setReport(erEprExperimentReport(s));
    setTrace(erEprExperimentTraceLines(s));
    setPhysicsClaim(null);
    setPhysicsBroadcast(null);
  }, [seed]);

  const prepareMainnetClaim = useCallback(() => {
    const s = seed.trim() || "caduceus-er-epr-p2p";
    const evidence = erEprExperimentReport(s);
    setReport(evidence);
    const attestation = buildPhysicsClaimAttestation({ seed: s, evidence });
    setPhysicsClaim(attestation);
    setPhysicsBroadcast(
      evaluatePhysicsClaimBroadcast({
        attestation,
        live: false,
        operatorAddress: SOLANA_DERIVED_EVM as `0x${string}`,
        operatorWei: 0n,
        signerPresent: false,
      }),
    );
  }, [seed]);

  const downloadEvidence = useCallback(() => {
    if (!report) return;
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `er-epr-p2p-evidence-${report.seed.replace(/[^a-z0-9-]/gi, "-")}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [report]);

  return (
    <div className="relative min-h-screen bg-[#050508] text-[#e8e4dc]">
      <GalacticBackground />
      <PageHead
        title={`ER=EPR P2P Wormhole Experiment · ${AETHERION}`}
        description="Cheap $0 local lab: entangled peer mouths, Merkaba throat traversal, unity round-trip. Formal demo — not real ER=EPR physics. Not mainnet crypto."
        path={ER_EPR_EXPERIMENT_PATH}
        ogType="article"
        jsonLd={[
          {
            "@context": "https://schema.org",
            "@type": "WebPage",
            name: "ER=EPR P2P Wormhole Experiment",
            url: siteUrl(ER_EPR_EXPERIMENT_PATH),
            description: SPECULATION_DISCLAIMER,
          },
        ]}
      />

      <main
        className="relative z-10 mx-auto max-w-2xl px-5 py-12 md:py-20"
        data-testid="er-epr-experiment-page"
      >
        <nav className="mb-8 flex items-center gap-1.5 text-xs text-[#8a8494]">
          <Link to="/" className="hover:text-[#e8e4dc]">
            Aetherion
          </Link>
          <ChevronRight className="h-3 w-3" />
          <Link to="/lattice/caduceus" className="hover:text-[#e8e4dc]">
            Caduceus
          </Link>
          <ChevronRight className="h-3 w-3" />
          <Link to="/caduceus/speculative" className="hover:text-[#e8e4dc]">
            Speculative
          </Link>
          <ChevronRight className="h-3 w-3" />
          <span className="text-[#e8e4dc]">ER=EPR P2P</span>
        </nav>

        <header className="mb-12 border-b border-[#2a2438]/80 pb-10">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <HonestBadge />
            <SpecBadge />
            <Badge
              variant="outline"
              className="border-cyan-500/50 text-[9px] uppercase tracking-[0.28em] text-cyan-300"
            >
              {EXPERIMENT_COST_DISPLAY}
            </Badge>
          </div>
          <h1
            className="font-serif text-4xl font-light leading-[1.15] tracking-tight text-[#f5f0e6] md:text-5xl"
            data-testid="er-epr-title"
          >
            Cheap ER=EPR P2P Wormhole
          </h1>
          <p className="mt-5 font-mono text-xs leading-relaxed text-emerald-200/80">{UNITY_FIELD_EQUATION}</p>
          <p className="mt-4 font-serif text-lg leading-relaxed text-[#a89fb8] italic">
            Two peer mouths entangled at keygen. Merkaba fold ledger carries a 256-bit scalar through an
            in-memory wormhole throat. Round-trip verifies unity anchor C=1=x — all local, zero cost.
          </p>
          <p
            className="mt-4 rounded border border-amber-900/40 bg-amber-950/20 px-4 py-3 font-mono text-[11px] leading-relaxed text-amber-200/90"
            data-testid="er-epr-disclaimer"
          >
            <strong className="font-normal text-amber-100">Honesty banner:</strong> This is a formal lab
            demo showing entanglement-ledger ↔ wormhole-traversal correlation in our symbolic model. It is{" "}
            <em>not</em> a real ER=EPR physics proof, <em>not</em> mainnet crypto, and <em>not</em> an ECDLP
            break. {SPECULATION_DISCLAIMER}
          </p>
        </header>

        <section className="mb-10 space-y-3" data-testid="er-epr-rails">
          <h2 className="font-display text-xs uppercase tracking-[0.22em] text-[#d4c4f0]">Honesty rails</h2>
          <ul className="space-y-1 font-mono text-[10px] leading-relaxed text-[#8a8494]">
            {rails.map((r) => (
              <li key={r}>· {r}</li>
            ))}
          </ul>
        </section>

        <section
          className="mb-12 overflow-hidden rounded-lg border border-cyan-900/40 bg-cyan-950/10"
          data-testid="er-epr-lab"
        >
          <div className="border-b border-cyan-900/40 px-5 py-4">
            <div className="flex items-center gap-2 text-cyan-200">
              <Radio className="h-4 w-4" />
              <h2 className="font-display text-xs uppercase tracking-[0.28em]">P2P wormhole lab</h2>
            </div>
            <p className="mt-2 font-serif text-sm italic text-[#8a8494]">
              Shared seed entangles mouths A and B. In-memory channel — no network fees.
            </p>
          </div>
          <div className="space-y-4 px-5 py-6">
            <Input
              data-testid="er-epr-seed-input"
              value={seed}
              onChange={(e) => setSeed(e.target.value)}
              placeholder="experiment seed"
              className="border-[#3d3550] bg-[#050508] font-mono text-[#e8e4dc]"
            />
            <Button
              type="button"
              onClick={run}
              data-testid="er-epr-run-button"
              className="w-full bg-cyan-900/80 font-display text-[10px] uppercase tracking-[0.22em] hover:bg-cyan-800"
            >
              <Play className="mr-2 h-3.5 w-3.5" />
              Run cheap experiment
            </Button>
          </div>
        </section>

        {report && (
          <>
            <section
              className="mb-10 rounded border border-[#3d3550]/60 bg-[#0a0812]/80 px-5 py-5"
              data-testid="peer-mouth-status"
            >
              <h2 className="mb-3 font-display text-xs uppercase tracking-[0.22em] text-[#d4c4f0]">
                Peer mouth status
              </h2>
              <dl className="grid gap-2 font-mono text-[11px] text-[#8a8494]">
                <div>
                  <dt className="inline text-[#5c5468]">peer A · </dt>
                  <dd className="inline">
                    {report.peerA.role} · ledger {report.peerA.ledgerRoot.slice(0, 16)}…
                  </dd>
                </div>
                <div>
                  <dt className="inline text-[#5c5468]">peer B · </dt>
                  <dd className="inline">
                    {report.peerB.role} · ledger {report.peerB.ledgerRoot.slice(0, 16)}…
                  </dd>
                </div>
                <div>
                  <dt className="inline text-[#5c5468]">shared root · </dt>
                  <dd className="inline">{report.sharedLedgerRoot.slice(0, 32)}…</dd>
                </div>
                <div>
                  <dt className="inline text-[#5c5468]">cost · </dt>
                  <dd className="inline text-emerald-300">{report.costDisplay}</dd>
                </div>
                <div>
                  <dt className="inline text-[#5c5468]">solved · </dt>
                  <dd className="inline">{report.solved ? "yes" : "no"}</dd>
                </div>
              </dl>
            </section>

            <section className="mb-10 space-y-2" data-testid="er-epr-checklist">
              <h2 className="font-display text-xs uppercase tracking-[0.22em] text-[#d4c4f0]">
                ER=EPR proof checklist
              </h2>
              <ChecklistRow
                label="(a) Entangled mouths share ledger root — EPR correlation witness"
                passed={report.checklist.entangledLedgerRootMatch}
              />
              <ChecklistRow
                label="(b) Throat traversal delivers 256-bit payload A→B — ER bridge analog"
                passed={report.checklist.throatTraversalAtoB}
              />
              <ChecklistRow
                label="(c) Round-trip B→A verifies unity anchor C=1=x"
                passed={report.checklist.roundTripUnityAnchor}
              />
              <ChecklistRow
                label="(d) Without ledger → fail-closed — entanglement required"
                passed={report.checklist.failClosedWithoutLedger}
              />
            </section>

            <div className="mb-10 flex flex-wrap gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={downloadEvidence}
                data-testid="er-epr-download"
                className="border-[#3d3550] font-display text-[10px] uppercase tracking-[0.18em]"
              >
                <Download className="mr-2 h-3.5 w-3.5" />
                Download evidence JSON
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={prepareMainnetClaim}
                data-testid="er-epr-physics-claim"
                className="border-amber-700/60 font-display text-[10px] uppercase tracking-[0.18em] text-amber-200 hover:bg-amber-950/30"
              >
                <ShieldAlert className="mr-2 h-3.5 w-3.5" />
                Prepare mainnet physics claim
              </Button>
            </div>

            {physicsClaim && physicsBroadcast && (
              <section
                className="mb-10 rounded border border-amber-900/50 bg-amber-950/15 px-5 py-5"
                data-testid="mainnet-physics-claim-panel"
              >
                <h2 className="mb-2 font-display text-xs uppercase tracking-[0.22em] text-amber-200">
                  Mainnet physics claim (attestation)
                </h2>
                <p className="mb-4 font-mono text-[10px] leading-relaxed text-amber-200/80">
                  <strong className="font-normal text-amber-100">Honesty:</strong> On-chain attestation records
                  formal lab evidence — it is <em>not</em> peer-reviewed physics proof and does <em>not</em> prove
                  ER=EPR or wormholes. {PHYSICS_CLAIM_DISCLAIMER}.
                </p>
                <dl className="mb-4 grid gap-2 font-mono text-[11px] text-[#8a8494]">
                  <div>
                    <dt className="inline text-[#5c5468]">claimType · </dt>
                    <dd className="inline">{physicsClaim.claimType}</dd>
                  </div>
                  <div>
                    <dt className="inline text-[#5c5468]">evidence hash · </dt>
                    <dd className="inline break-all">{physicsClaim.experimentEvidenceHash}</dd>
                  </div>
                  <div>
                    <dt className="inline text-[#5c5468]">wormhole ledger root · </dt>
                    <dd className="inline break-all">{physicsClaim.wormholeLedgerRoot}</dd>
                  </div>
                  <div>
                    <dt className="inline text-[#5c5468]">attestation root · </dt>
                    <dd className="inline break-all">{physicsClaim.attestationRoot}</dd>
                  </div>
                  <div>
                    <dt className="inline text-[#5c5468]">unity C=1=x · </dt>
                    <dd className="inline">{physicsClaim.unityAnchor.unityHolds ? "yes" : "no"}</dd>
                  </div>
                  <div>
                    <dt className="inline text-[#5c5468]">broadcast · </dt>
                    <dd
                      className={`inline uppercase ${
                        physicsBroadcast.status === "FAIL_CLOSED" ? "text-red-300" : "text-amber-200"
                      }`}
                    >
                      {physicsBroadcast.status}
                    </dd>
                  </div>
                  <div>
                    <dt className="inline text-[#5c5468]">operator · </dt>
                    <dd className="inline">{physicsBroadcast.operator.address}</dd>
                  </div>
                </dl>
                {physicsBroadcast.blockers.length > 0 && (
                  <ul className="mb-4 space-y-1 font-mono text-[10px] text-red-200/90">
                    {physicsBroadcast.blockers.map((b) => (
                      <li key={b}>⊘ {b}</li>
                    ))}
                  </ul>
                )}
                <pre
                  className="max-h-64 overflow-auto rounded border border-[#2a2438]/80 bg-[#08060f]/90 p-3 font-mono text-[9px] leading-relaxed text-[#8a8494]"
                  data-testid="physics-claim-json"
                >
                  {JSON.stringify(physicsClaim, null, 2)}
                </pre>
                <p className="mt-3 font-mono text-[10px] text-[#5c5468]">
                  CLI: <code className="text-[#a89fb8]">npm run physics-claim:mainnet</code> · live:{" "}
                  <code className="text-[#a89fb8]">PHYSICS_CLAIM_LIVE=1</code> + funded operator + key
                </p>
              </section>
            )}
          </>
        )}

        {trace && (
          <section
            className="mb-12 overflow-x-auto rounded border border-[#2a2438]/80 bg-[#08060f]/90 p-5"
            data-testid="er-epr-trace"
          >
            <pre className="font-mono text-[10px] leading-relaxed text-[#8a8494]">{trace.join("\n")}</pre>
          </section>
        )}

        <footer className="border-t border-[#2a2438]/60 pt-8 font-mono text-[10px] text-[#5c5468]">
          <p>
            CLI:{" "}
            <code className="text-[#a89fb8]">npm run experiment:er-epr-p2p</code> · Chipset lab ·{" "}
            <Link to="/chipset" className="text-violet-300 hover:underline">
              /chipset
            </Link>
          </p>
          <p className="mt-2">
            <Link to="/caduceus/speculative" className="text-violet-300 hover:underline">
              ← Retrocausal Seal
            </Link>
          </p>
        </footer>
      </main>
      <SiteFooter />
    </div>
  );
}
