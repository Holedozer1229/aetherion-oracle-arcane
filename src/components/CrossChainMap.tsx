// Cross-chain liquidity map: SKYNT (Ethereum) ↔ wURUU (Solana) ↔ ATART (Bitcoin),
// bridged by URUU over zkSync. Presentational only — no wallet, no RPC.
import { Link } from "react-router-dom";
import { ArrowLeftRight, Link2, Waves } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface Node {
  chain: string;
  tick: string;
  standard: string;
  venue: string;
  note: string;
  accent: string;
  href: string;
}

const NODES: Node[] = [
  {
    chain: "Ethereum",
    tick: "SKYNT",
    standard: "ERC-20",
    venue: "WETH pair",
    note: "Pool depth anchors the reference price for the whole lattice.",
    accent: "text-primary",
    href: "/token/skynt",
  },
  {
    chain: "Solana",
    tick: "wURUU",
    standard: "SPL · wrapped",
    venue: "Two-way curve",
    note: "Disclosed 1% cap. Sell is open. No exclusive relayer.",
    accent: "text-accent",
    href: "/token/lattice",
  },
  {
    chain: "Bitcoin",
    tick: "ATART",
    standard: "BRC-20",
    venue: "UniSat",
    note: "Reading receipts route a BRC-20 bonus into the curve.",
    accent: "text-gold",
    href: "/claim/tart",
  },
];

const EDGES = [
  { from: "SKYNT", to: "wURUU", label: "WETH → pool depth" },
  { from: "ATART", to: "wURUU", label: "BRC-20 bonus" },
];

export default function CrossChainMap() {
  return (
    <section aria-labelledby="crosschain-heading" className="space-y-4">
      <div className="flex items-center gap-2">
        <Waves className="h-5 w-5 text-primary" aria-hidden="true" />
        <h2
          id="crosschain-heading"
          className="font-display text-2xl uppercase tracking-widest text-primary"
        >
          Cross-chain lattice
        </h2>
      </div>
      <p className="text-sm md:text-base leading-relaxed text-foreground/90">
        Three chains, one liquidity surface. Ethereum carries the SKYNT/WETH
        pair, Solana hosts the two-way wURUU curve (1% maximum protocol
        fee), and Bitcoin issues ATART as a BRC-20. Any wrap of
        immutable URUU is opt-in. See the{" "}
        <Link to="/token/lattice" className="text-primary hover:underline">
          fair lattice
        </Link>{" "}
        for the rule sheet.
      </p>

      <div className="grid gap-3 md:grid-cols-3">
        {NODES.map((n) => (
          <Card key={n.tick} className="bg-card/60 backdrop-blur-sm">
            <CardContent className="space-y-2 p-4">
              <Badge variant="outline" className="text-[10px] uppercase tracking-widest">
                {n.chain}
              </Badge>
              <Link to={n.href} className={`font-mono text-lg hover:underline ${n.accent}`}>{n.tick}</Link>
              <div className="font-mono text-xs text-muted-foreground">{n.standard}</div>
              <div className="text-sm font-medium">{n.venue}</div>
              <p className="text-xs leading-relaxed text-muted-foreground">{n.note}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <ul className="grid gap-2 sm:grid-cols-2">
        {EDGES.map((e) => (
          <li
            key={`${e.from}-${e.to}`}
            className="flex items-center gap-2 rounded-md border border-border bg-card/40 px-3 py-2 text-xs backdrop-blur-sm"
          >
            <ArrowLeftRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span className="font-mono">{e.from}</span>
            <span className="text-muted-foreground">→</span>
            <span className="font-mono">{e.to}</span>
            <span className="ml-auto text-muted-foreground">{e.label}</span>
          </li>
        ))}
      </ul>

      <div className="flex items-center gap-2 rounded-md border border-primary/40 bg-primary/5 px-3 py-2 text-xs">
        <Link2 className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
        <span>
          <strong>URUU wrap</strong> — immutable zkSync token, opt-in only.
          No exclusive relayer. Rule sheet:{" "}
          <Link to="/token/lattice" className="text-primary hover:underline">
            fair lattice
          </Link>
          .
        </span>
      </div>
    </section>
  );
}
