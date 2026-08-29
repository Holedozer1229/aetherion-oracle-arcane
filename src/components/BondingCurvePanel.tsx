import { useId, useMemo, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import {
  DEFAULT_CURVE,
  DEFAULT_SCALE,
  MIN_N,
  MAX_N,
  PROTOCOL_FEE_PERCENT,
  quoteBuy,
  quoteSell,
  roundTrip,
  formatSol,
  formatWuruu,
  spotPrice,
  sampleCurve,
  type Curve,
} from "@/lib/customBondingCurve";

type Side = "buy" | "sell";

export default function BondingCurvePanel() {
  const [side, setSide] = useState<Side>("buy");
  const [amount, setAmount] = useState("1");
  const [n, setN] = useState(DEFAULT_CURVE.n);
  const [sold, setSold] = useState(DEFAULT_CURVE.sold);
  const plotId = useId();

  const curve: Curve = useMemo(
    () => ({ ...DEFAULT_CURVE, n, sold }),
    [n, sold],
  );

  const parsed = Number(amount);
  const valid = Number.isFinite(parsed) && parsed > 0;
  const buy = valid && side === "buy" ? quoteBuy(parsed, curve) : null;
  const sell = valid && side === "sell" ? quoteSell(parsed, curve) : null;
  const trip = valid && side === "buy" ? roundTrip(parsed, curve) : null;
  const mid = spotPrice(curve);
  const samples = useMemo(() => sampleCurve(curve, 72, DEFAULT_SCALE * 2), [curve]);

  return (
    <Card className="bg-card/60 backdrop-blur-sm" data-testid="custom-bonding-curve">
      <CardContent className="space-y-5 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-xl uppercase tracking-widest text-accent">
            Custom bonding curve
          </h2>
          <p className="font-mono text-[11px] text-muted-foreground">
            Spot {formatSol(mid, 8)} SOL · fee {PROTOCOL_FEE_PERCENT}% cap
          </p>
        </div>

        <p className="font-mono text-[11px] leading-relaxed text-muted-foreground">
          P(s) = P₀ · (1 + s / S)<sup>n</sup>
          {" · "}two-way integral · n = {n.toFixed(2)}
        </p>

        <CurvePlot samples={samples} sold={sold} sMax={DEFAULT_SCALE * 2} plotId={plotId} />

        <div className="space-y-3">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="curve-n">Curvature n</Label>
              <span className="font-mono text-[11px] text-muted-foreground">
                {n === 0 ? "flat" : n < 1 ? "gentle" : n === 1 ? "linear" : "steep"}
              </span>
            </div>
            <Slider
              id="curve-n"
              min={MIN_N}
              max={MAX_N}
              step={0.05}
              value={[n]}
              onValueChange={(v) => setN(v[0] ?? DEFAULT_CURVE.n)}
              aria-label="Bonding curve curvature"
            />
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="curve-sold">Tokens on the curve</Label>
              <span className="font-mono text-[11px] text-muted-foreground">
                {formatWuruu(sold, 0)}
              </span>
            </div>
            <Slider
              id="curve-sold"
              min={0}
              max={DEFAULT_SCALE}
              step={50_000}
              value={[sold]}
              onValueChange={(v) => setSold(v[0] ?? 0)}
              aria-label="Tokens currently sold onto the curve"
            />
          </div>
        </div>

        <div className="flex gap-2" role="group" aria-label="Swap side">
          <Button
            type="button"
            size="sm"
            variant={side === "buy" ? "default" : "outline"}
            onClick={() => setSide("buy")}
          >
            Buy wURUU
          </Button>
          <Button
            type="button"
            size="sm"
            variant={side === "sell" ? "default" : "outline"}
            onClick={() => setSide("sell")}
          >
            Sell wURUU
          </Button>
        </div>

        <div className="space-y-2">
          <Label htmlFor="curve-amount">
            {side === "buy" ? "SOL in" : "wURUU in"}
          </Label>
          <Input
            id="curve-amount"
            type="number"
            min="0"
            step="any"
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </div>

        {buy && (
          <dl className="divide-y divide-border text-sm">
            <Row k="Protocol fee" v={`${formatSol(buy.feeSol)} SOL`} />
            <Row k="You receive" v={`${formatWuruu(buy.tokensOut)} wURUU`} />
            <Row k="Price after" v={`${formatSol(buy.priceAfter, 8)} SOL`} />
            <Row k="Impact" v={`${buy.priceImpactPct.toFixed(3)}%`} />
            {trip && (
              <Row
                k="If you sell it back"
                v={`${formatSol(trip.recovered)} SOL recovered · ${trip.leakedPct.toFixed(2)}% round-trip cost`}
              />
            )}
          </dl>
        )}

        {sell && (
          <dl className="divide-y divide-border text-sm">
            <Row k="Protocol fee" v={`${formatWuruu(sell.feeTokens)} wURUU`} />
            <Row k="You receive" v={`${formatSol(sell.solOut)} SOL`} />
            <Row k="Price after" v={`${formatSol(sell.priceAfter, 8)} SOL`} />
            <Row k="Impact" v={`${sell.priceImpactPct.toFixed(3)}%`} />
          </dl>
        )}

        <p className="text-xs leading-relaxed text-muted-foreground">
          Illustrative virtual curve (P₀ {formatSol(DEFAULT_CURVE.p0, 8)} SOL,
          S {formatWuruu(DEFAULT_SCALE, 0)}). This panel does not send a
          transaction. Exit is the sell side — the inverse integral, not an
          operator unlock.
        </p>
      </CardContent>
    </Card>
  );
}

function CurvePlot({
  samples,
  sold,
  sMax,
  plotId,
}: {
  samples: Array<{ s: number; p: number }>;
  sold: number;
  sMax: number;
  plotId: string;
}) {
  const W = 640;
  const H = 160;
  const pad = { l: 8, r: 8, t: 10, b: 10 };
  const innerW = W - pad.l - pad.r;
  const innerH = H - pad.t - pad.b;
  const yMax = Math.max(...samples.map((p) => p.p), 1e-12);
  const x = (s: number) => pad.l + (s / sMax) * innerW;
  const y = (p: number) => pad.t + innerH - (p / yMax) * innerH;
  const d = samples
    .map((pt, i) => `${i === 0 ? "M" : "L"}${x(pt.s).toFixed(2)},${y(pt.p).toFixed(2)}`)
    .join(" ");
  const markerX = x(Math.min(sold, sMax));
  const markerY = y(samples.reduce((best, pt) =>
    Math.abs(pt.s - sold) < Math.abs(best.s - sold) ? pt : best
  , samples[0]!).p);

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-labelledby={`${plotId}-title ${plotId}-desc`}
      className="h-36 w-full overflow-visible rounded-md border border-border/60 bg-background/40"
    >
      <title id={`${plotId}-title`}>Bonding curve price versus tokens sold</title>
      <desc id={`${plotId}-desc`}>
        Spot price rises with tokens sold. The marker is the current position on the curve.
      </desc>
      <path d={d} fill="none" stroke="hsl(var(--primary))" strokeWidth="2.5" />
      <line
        x1={markerX}
        y1={pad.t}
        x2={markerX}
        y2={H - pad.b}
        stroke="hsl(var(--gold))"
        strokeDasharray="4 3"
        strokeWidth="1"
      />
      <circle cx={markerX} cy={markerY} r="5" fill="hsl(var(--gold))" />
    </svg>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2">
      <dt className="text-muted-foreground">{k}</dt>
      <dd className="text-right font-mono text-xs md:text-sm">{v}</dd>
    </div>
  );
}
