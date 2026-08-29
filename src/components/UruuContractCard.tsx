import { ExternalLink } from "lucide-react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import {
  URUU_ADDRESS,
  URUU_CHAIN,
  URUU_CURVE_STATUS,
  URUU_EXPLORER,
  URUU_STANDARD,
  URUU_STATUS,
  URUU_TICK,
  URUU_WRAP_STATUS,
  uruuShort,
} from "@/lib/uruu";

export default function UruuContractCard({ compact = false }: { compact?: boolean }) {
  return (
    <section
      aria-labelledby="uruu-contract"
      className="rounded-md border border-primary/40 bg-primary/5 p-4"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 id="uruu-contract" className="font-display text-sm uppercase tracking-widest">
          {URUU_TICK} on {URUU_CHAIN}
        </h2>
        <Badge variant="outline" className="text-[10px] uppercase tracking-widest">
          Token {URUU_STATUS}
        </Badge>
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 font-mono text-xs">
        <dt className="text-muted-foreground">Standard</dt>
        <dd>{URUU_STANDARD}</dd>
        <dt className="text-muted-foreground">Contract</dt>
        <dd className="truncate">
          <a
            href={URUU_EXPLORER}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-primary hover:underline"
          >
            {uruuShort} <ExternalLink className="h-3 w-3" />
          </a>
        </dd>
        <dt className="text-muted-foreground">Wrap</dt>
        <dd>{URUU_WRAP_STATUS}</dd>
        <dt className="text-muted-foreground">Curve</dt>
        <dd>{URUU_CURVE_STATUS}</dd>
      </dl>
      {!compact && (
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
          The token contract is live. The{" "}
          <Link to="/token/lattice" className="text-primary hover:underline">
            custom bonding curve
          </Link>{" "}
          is a calculator with a 1% fee cap — it does not hold or move{" "}
          {URUU_TICK}. Do not send funds to any wrap or pool address shown as a demo.
          Full address: <span className="break-all font-mono">{URUU_ADDRESS}</span>
        </p>
      )}
    </section>
  );
}
