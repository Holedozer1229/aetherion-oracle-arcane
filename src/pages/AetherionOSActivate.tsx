/**
 * /aetherion-os/activate — AetherionOS activation ceremony UI.
 * Loads public/treasure/aetherion-os-activation.json; labs run locally via npm script.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { RefreshCw, Shield, Zap } from "lucide-react";
import { PageHead } from "@/components/PageHead";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  AETHERION_OS_ACTIVATE_ROUTE,
  AETHERION_OS_ACTIVATION_PATH,
  type AetherionOsActivation,
  type ActivationStepStatus,
} from "@/lib/aetherionOS/activation";

const STATUS_STYLE: Record<ActivationStepStatus, string> = {
  ACTIVATED: "border-emerald-500/40 text-emerald-200 bg-emerald-950/20",
  DRY_RUN: "border-cyan-500/40 text-cyan-200 bg-cyan-950/20",
  FAIL_CLOSED: "border-amber-500/40 text-amber-200 bg-amber-950/20",
  PENDING_FUNDING: "border-violet-500/40 text-violet-200 bg-violet-950/20",
};

const CHECKLIST_LABELS: Record<keyof AetherionOsActivation["checklist"], string> = {
  unityField: "Unity field",
  wormhole: "Wormhole traversal",
  erEpr: "ER=EPR ledger",
  kmsFrontier: "KMS frontier",
  chipsetLabs: "Chipset labs",
  bridgeDeploy: "Bridge deploy",
};

export default function AetherionOSActivate() {
  const [report, setReport] = useState<AetherionOsActivation | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setErr(null);
    try {
      const res = await fetch(`${AETHERION_OS_ACTIVATION_PATH}?t=${Date.now()}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setReport((await res.json()) as AetherionOsActivation);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to load activation report");
      setReport(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const checklistEntries = useMemo(() => {
    if (!report) return [];
    return Object.entries(report.checklist) as Array<[keyof AetherionOsActivation["checklist"], boolean]>;
  }, [report]);

  return (
    <main className="min-h-screen bg-[radial-gradient(ellipse_at_top,_#0a1020_0%,_#050508_55%,_#020204_100%)] text-foreground">
      <PageHead
        title="AetherionOS Activation | Aetherion"
        description="Honest activation ceremony — local labs, evidence JSON, helm dry-runs. Live mainnet requires operator L1 gas. 137 ETH is proof-ledger only."
        path={AETHERION_OS_ACTIVATE_ROUTE}
      />
      <div className="mx-auto max-w-3xl space-y-8 px-4 py-10 sm:px-6">
        <header className="space-y-3">
          <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-cyan-200/80">
            AetherionOS · SphinxOS · Helm
          </p>
          <h1 className="font-serif text-4xl leading-tight text-cyan-50 sm:text-5xl">AetherionOS Activation</h1>
          <p className="max-w-xl text-sm text-muted-foreground">
            Multi-step ceremony: unity field, wormhole, ER=EPR, chipset labs, KMS frontier, bridge deploy status,
            then helm pipeline dry-runs. No fake txs — operator{" "}
            <span className="font-mono text-foreground/80">0xf8F395…47d6</span> needs L1 ETH for live broadcast.
          </p>
          {report && (
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline" className="font-mono text-[10px]">
                verdict {report.verdict}
              </Badge>
              <Badge variant="outline" className="font-mono text-[10px]">
                mode {report.mode}
              </Badge>
              <Badge variant="outline" className="font-mono text-[10px]">
                attestation {report.attestationRoot.slice(0, 14)}…
              </Badge>
            </div>
          )}
        </header>

        <div className="flex gap-2">
          <Button type="button" size="sm" variant="outline" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh report
          </Button>
        </div>

        {err && (
          <p className="rounded border border-amber-500/30 bg-amber-950/20 p-3 text-sm text-amber-100">
            {err}. Run <span className="font-mono">npm run aetherion:activate</span> to generate the report.
          </p>
        )}

        {report && (
          <>
            <section className="grid gap-3 sm:grid-cols-3">
              {checklistEntries.map(([key, ok]) => (
                <div
                  key={key}
                  className={`rounded-md border p-3 ${ok ? "border-emerald-500/30 bg-emerald-950/10" : "border-amber-500/20 bg-black/30"}`}
                >
                  <div className="flex items-center gap-2">
                    {ok ? <Zap className="h-4 w-4 text-emerald-400" /> : <Shield className="h-4 w-4 text-amber-400" />}
                    <span className="font-mono text-[10px] uppercase tracking-wider">{CHECKLIST_LABELS[key]}</span>
                  </div>
                  <p className="mt-1 font-mono text-xs">{ok ? "✓" : "—"}</p>
                </div>
              ))}
            </section>

            <section className="space-y-2">
              <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-violet-200">Activation steps</h2>
              <ul className="space-y-2">
                {report.steps.map((step) => (
                  <li
                    key={step.id}
                    className={`rounded-md border p-3 ${STATUS_STYLE[step.status]}`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs font-medium">{step.label}</span>
                      <Badge variant="outline" className="font-mono text-[9px]">
                        {step.status}
                      </Badge>
                    </div>
                    <p className="mt-1 text-[11px] text-muted-foreground">{step.detail}</p>
                    {step.command && (
                      <p className="mt-1 font-mono text-[10px] text-foreground/70">{step.command}</p>
                    )}
                    {step.unlock?.length ? (
                      <ul className="mt-1 list-disc pl-4 text-[10px] text-violet-200/80">
                        {step.unlock.map((u) => (
                          <li key={u}>{u}</li>
                        ))}
                      </ul>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>

            <section className="space-y-2 rounded-md border border-amber-500/20 bg-black/30 p-4">
              <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-amber-200">Blockers</h2>
              <ul className="list-disc space-y-1 pl-5 text-[11px] text-muted-foreground">
                {report.blockers.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            </section>

            <section className="space-y-2 rounded-md border border-emerald-500/20 bg-black/30 p-4">
              <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-emerald-200">Unlock full activation</h2>
              <ul className="list-decimal space-y-1 pl-5 text-[11px] text-muted-foreground">
                {report.unlock.map((u) => (
                  <li key={u}>{u}</li>
                ))}
              </ul>
            </section>

            <p className="text-center text-[10px] text-muted-foreground">
              <Link to="/" className="underline underline-offset-2">
                helm dashboard
              </Link>
              {" · "}
              <Link to="/bridge" className="underline underline-offset-2">
                SphinxOS bridge
              </Link>
              {" · "}
              <Link to="/chipset" className="underline underline-offset-2">
                chipset lab
              </Link>
              {" · "}
              <Link to="/live-ledger" className="underline underline-offset-2">
                live ledger
              </Link>
              {" · "}
              <span className="font-mono">{report.ceremony.script}</span>
            </p>
          </>
        )}
      </div>
    </main>
  );
}
