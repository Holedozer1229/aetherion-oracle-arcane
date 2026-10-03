/**
 * Active EIPs, BIPs, and legal EIN attestation hooks across the Aetherion stack.
 */

import { useMemo } from "react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  activeStandards,
  buildGlobalStandardsMetadata,
  GLOBAL_STANDARDS,
  LEGAL_ENTITY,
  type StandardEntry,
} from "@/lib/globalStandardsRegistry";

type Props = {
  surface?: StandardEntry["surfaces"][number];
  compact?: boolean;
  className?: string;
};

function kindColor(kind: StandardEntry["kind"]): string {
  if (kind === "EIP") return "border-cyan-500/40 text-cyan-300";
  if (kind === "BIP") return "border-amber-500/40 text-amber-300";
  return "border-violet-500/40 text-violet-300";
}

export default function GlobalStandardsPanel({ surface, compact = false, className = "" }: Props) {
  const meta = useMemo(() => buildGlobalStandardsMetadata(), []);
  const entries = useMemo(() => {
    if (!surface) return activeStandards();
    return GLOBAL_STANDARDS.filter((s) => s.surfaces.includes(surface) && s.active);
  }, [surface]);

  return (
    <Card className={`border-border/60 bg-card/40 backdrop-blur ${className}`}>
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-medium flex items-center gap-2 flex-wrap">
          Global standards
          <Badge variant="outline" className="text-xs">
            {meta.activeCount} active
          </Badge>
          {!compact && (
            <Link to="/docs/GLOBAL-STANDARDS-EIP-BIP" className="text-xs text-primary hover:underline ml-auto">
              docs
            </Link>
          )}
        </CardTitle>
        {!compact && (
          <p className="text-xs text-muted-foreground">
            EIPs · BIPs · EIN attestation wired across bridge, deploy, claim, and chipset.
          </p>
        )}
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {entries.map((s) => (
            <Badge key={s.id} variant="outline" className={`text-[10px] ${kindColor(s.kind)}`}>
              {s.id}
            </Badge>
          ))}
        </div>
        {!compact && (
          <>
            <div className="text-xs text-muted-foreground space-y-1">
              <p>
                <span className="text-foreground/80">Legal entity:</span> {LEGAL_ENTITY.name} ·{" "}
                {LEGAL_ENTITY.founder}
              </p>
              <p>
                <span className="text-foreground/80">EIN:</span>{" "}
                {meta.ein.ein ?? "pending (G1 g1-ein-bank)"}
              </p>
              <p className="font-mono text-[10px] opacity-70 truncate">
                digest {meta.standardsDigest.slice(0, 22)}…
              </p>
            </div>
            <p className="text-[10px] text-muted-foreground">
              Audit: <code className="text-primary">npm run standards:audit</code>
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
}
