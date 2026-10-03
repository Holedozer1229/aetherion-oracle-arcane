import { useCallback, useState } from "react";
import { Download, Copy, Check, AlertTriangle, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  MANUAL_CLAIM_EXPORT_PATH,
  MANUAL_CLAIM_HONESTY,
  type ManualClaimExport,
} from "@/lib/qai/manualClaimExport";

type Props = {
  className?: string;
  compact?: boolean;
};

export function ManualClaimExportPanel({ className = "", compact = false }: Props) {
  const [artifact, setArtifact] = useState<ManualClaimExport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(MANUAL_CLAIM_EXPORT_PATH);
      if (!res.ok) throw new Error(`${res.status} — run npm run claim:export`);
      setArtifact((await res.json()) as ManualClaimExport);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load export");
    } finally {
      setLoading(false);
    }
  }, []);

  const copyCalldata = async () => {
    const hex = artifact?.claimStarkProof.ethereum.calldata;
    if (!hex) return;
    await navigator.clipboard.writeText(hex);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const downloadBundle = () => {
    if (!artifact) return;
    const blob = new Blob([JSON.stringify(artifact, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "manual-claim-export.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const verdictVariant =
    artifact?.verdict === "SUBMIT_READY"
      ? "default"
      : artifact?.verdict === "VALIDATED_EVIDENCE"
        ? "secondary"
        : "destructive";

  return (
    <section
      className={`rounded-xl border border-border/60 bg-card/40 p-4 backdrop-blur-sm ${className}`}
      data-testid="manual-claim-export-panel"
    >
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-display text-sm uppercase tracking-wider text-foreground">
            Manual claim bundle
          </h2>
          {!compact && (
            <p className="mt-1 max-w-xl text-xs text-muted-foreground">{MANUAL_CLAIM_HONESTY}</p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={load} disabled={loading}>
            {loading ? "Loading…" : "Load export"}
          </Button>
          <Button size="sm" variant="default" onClick={downloadBundle} disabled={!artifact}>
            <Download className="mr-1 h-3.5 w-3.5" />
            Download bundle
          </Button>
        </div>
      </div>

      {error && (
        <p className="mb-2 text-xs text-destructive" role="alert">
          {error}
        </p>
      )}

      {artifact && (
        <div className="space-y-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={verdictVariant}>{artifact.verdict}</Badge>
            <span className="text-muted-foreground">
              spendable: {artifact.spendable ? "yes" : "no"} · {artifact.canonicalEthBooty} ETH proof-ledger
            </span>
          </div>

          <div className="rounded-lg border border-border/40 bg-background/50 p-3 font-mono text-[11px] break-all">
            <div className="mb-1 text-muted-foreground">claimStarkProof calldata (value=0)</div>
            <code>{artifact.claimStarkProof.ethereum.calldata}</code>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={copyCalldata}>
              {copied ? <Check className="mr-1 h-3.5 w-3.5" /> : <Copy className="mr-1 h-3.5 w-3.5" />}
              {copied ? "Copied" : "Copy calldata"}
            </Button>
            <Button size="sm" variant="outline" asChild>
              <a href={MANUAL_CLAIM_EXPORT_PATH} target="_blank" rel="noreferrer">
                <ExternalLink className="mr-1 h-3.5 w-3.5" />
                JSON
              </a>
            </Button>
          </div>

          {artifact.preflight.blockers.length > 0 && (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3">
              <div className="mb-1 flex items-center gap-1 font-medium text-amber-200">
                <AlertTriangle className="h-3.5 w-3.5" />
                Live submit blockers
              </div>
              <ul className="list-inside list-disc space-y-0.5 text-muted-foreground">
                {artifact.preflight.blockers.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            </div>
          )}

          {!compact && artifact.manualSteps.length > 0 && (
            <ol className="list-decimal space-y-1 pl-4 text-muted-foreground">
              {artifact.manualSteps.slice(0, 4).map((s) => (
                <li key={s.step}>
                  <span className="text-foreground">{s.title}</span> — {s.action}
                </li>
              ))}
              <li className="list-none pl-0 text-[10px]">… see export JSON for full {artifact.manualSteps.length} steps</li>
            </ol>
          )}
        </div>
      )}
    </section>
  );
}
