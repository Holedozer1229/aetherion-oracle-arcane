/**
 * /caduceus/speculative/transmutation — Transmute 137 grey-area playbook.
 */

import { useCallback, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { FlaskConical, Sparkles, Zap } from "lucide-react";
import { PageHead } from "@/components/PageHead";
import GalacticBackground from "@/components/GalacticBackground";
import SiteFooter from "@/components/SiteFooter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AETHERION } from "@/lib/brand";
import {
  TRANSMUTATION_HONESTY,
  TRANSMUTATION_PATH,
  TRANSMUTATION_THEORIES,
  composeTransmutation137,
  summarizeTransmutation137,
  type TransmutationLabel,
  type TransmutationPhase,
} from "@/lib/qai/transmutation137";
import { CANONICAL_BOOTY_ETH } from "@/lib/pirateTreasureFunding";

function LabelBadge({ label }: { label: TransmutationLabel }) {
  const colors: Record<TransmutationLabel, string> = {
    PROVEN: "border-emerald-500/50 text-emerald-300",
    GREY: "border-amber-500/50 text-amber-300",
    SPECULATIVE: "border-violet-500/50 text-violet-300",
    BLOCKED: "border-red-500/50 text-red-300",
  };
  return (
    <Badge variant="outline" className={`text-[9px] uppercase tracking-[0.22em] ${colors[label]}`}>
      {label}
    </Badge>
  );
}

function PhaseCard({ phase }: { phase: TransmutationPhase }) {
  const statusColors: Record<TransmutationPhase["status"], string> = {
    ready: "text-emerald-300",
    pending: "text-amber-300",
    blocked: "text-red-300",
    complete: "text-cyan-300",
  };
  return (
    <article
      className="rounded-md border border-white/10 bg-black/35 p-4 space-y-2"
      data-testid={`transmutation-phase-${phase.id}`}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-mono text-[10px] uppercase tracking-[0.2em] text-cyan-200">
          Phase {phase.id} · {phase.name}
        </h3>
        <LabelBadge label={phase.label} />
      </div>
      <p className={`font-mono text-sm ${statusColors[phase.status]}`}>{phase.status}</p>
      <p className="text-[11px] leading-relaxed text-muted-foreground">{phase.action}</p>
      {phase.command ? (
        <p className="font-mono text-[10px] text-violet-300/80 break-all">{phase.command}</p>
      ) : null}
    </article>
  );
}

export default function Transmutation137Page() {
  const [running, setRunning] = useState(false);
  const [log, setLog] = useState<string | null>(null);

  const artifact = useMemo(
    () => composeTransmutation137({ generatedAt: new Date().toISOString() }),
    [],
  );

  const runPlaybook = useCallback(() => {
    setRunning(true);
    const fresh = composeTransmutation137({ generatedAt: new Date().toISOString() });
    setLog(summarizeTransmutation137(fresh));
    setRunning(false);
  }, []);

  return (
    <div className="relative min-h-screen bg-[#050508] text-[#e8e4dc]">
      <GalacticBackground />
      <PageHead
        title={`Transmute 137 · Grey-Area Playbook · ${AETHERION}`}
        description={`Grey-area transmutation for ${CANONICAL_BOOTY_ETH} ETH proof-ledger.`}
        path={TRANSMUTATION_PATH}
      />
      <main className="relative z-10 mx-auto max-w-4xl space-y-10 px-4 py-12 sm:px-6" data-testid="transmutation-page">
        <header className="space-y-4">
          <h1 className="font-serif text-4xl text-amber-50" data-testid="transmutation-title">
            Transmute 137
          </h1>
          <p className="text-sm text-muted-foreground">{TRANSMUTATION_HONESTY}</p>
          <Badge variant="outline" data-testid="transmutation-verdict">
            verdict {artifact.verdict}
          </Badge>
        </header>

        <section className="rounded-lg border border-amber-500/20 bg-black/40 p-5 space-y-3">
          <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-amber-200">
            Best grey-area path (A→E)
          </h2>
          <p className="text-sm text-muted-foreground">{artifact.bestGreyPath.note}</p>
          <Button onClick={runPlaybook} disabled={running} data-testid="transmutation-run-playbook">
            <Sparkles className="mr-2 h-4 w-4" />
            Run playbook
          </Button>
          {log ? (
            <pre className="font-mono text-[10px] text-emerald-200/90 whitespace-pre-wrap" data-testid="transmutation-playbook-log">
              {log}
            </pre>
          ) : null}
        </section>

        <section className="space-y-4">
          <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-violet-200">Phase machine</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {artifact.phases.map((phase) => (
              <PhaseCard key={phase.id} phase={phase} />
            ))}
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-cyan-200">Theory registry</h2>
          <table className="w-full text-left text-[11px]">
            <tbody>
              {TRANSMUTATION_THEORIES.map((t) => (
                <tr key={t.id} className="border-b border-white/5">
                  <td className="p-2 font-mono">{t.rank}</td>
                  <td className="p-2">{t.name}</td>
                  <td className="p-2">
                    <LabelBadge label={t.label} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <nav className="flex gap-4 text-[11px]">
          <Link to="/caduceus/speculative">← Retrocausal Seal</Link>
        </nav>
      </main>
      <SiteFooter />
    </div>
  );
}
