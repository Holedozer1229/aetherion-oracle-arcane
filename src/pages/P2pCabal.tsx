import { Link } from "react-router-dom";
import { ArrowRight, Gauge, ShieldCheck, Sparkles, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import GalacticBackground from "@/components/GalacticBackground";

const strategies = [
  { name: "Sunforge", stance: "Aggressive", detail: "Bullish patterning. Short-term momentum with higher signal amplification." },
  { name: "Storm Cartel", stance: "Balanced", detail: "Stable pool allocation. Great for compounding across active market cycles." },
  { name: "Void Prophets", stance: "Defensive", detail: "Low-noise lane that rewards consistency and stronger referral depth." },
];

export default function P2pForgePage() {
  return (
    <div className="relative min-h-screen bg-background text-foreground">
      <GalacticBackground mode="lite" intensity={0.75} />
      <main className="relative z-10 mx-auto max-w-6xl px-5 py-10 sm:py-14">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-violet-300">P2P / forge</div>
            <h1 className="mt-2 font-saga text-4xl sm:text-5xl">Oracle-to-forge routing.</h1>
          </div>
          <Button asChild variant="outline">
            <Link to="/p2p">Back to hub</Link>
          </Button>
        </div>

        <section className="grid gap-4 md:grid-cols-3">
          {strategies.map((item) => (
            <Card key={item.name} className="border-border/60 bg-card/30">
              <CardContent className="space-y-4 p-5">
                <div className="flex items-center justify-between">
                  <span className="font-saga text-2xl text-foreground">{item.name}</span>
                  <span className="rounded-full border border-violet-500/40 bg-violet-500/10 px-2 py-1 text-[9px] uppercase tracking-[0.2em] text-violet-200">{item.stance}</span>
                </div>
                <p className="text-sm text-muted-foreground">{item.detail}</p>
                <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-200">+8% to +15% signal uplift</div>
              </CardContent>
            </Card>
          ))}
        </section>

        <section className="mt-12 grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
          <Card className="border-border/60 bg-card/30">
            <CardContent className="space-y-4 p-6">
              <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.25em] text-amber-300">
                <TrendingUp className="h-4 w-4" /> Current signal
              </div>
              <div className="font-saga text-3xl text-foreground">Bullish queue is active</div>
              <p className="text-sm text-muted-foreground">The network is favoring high-conviction, high-momentum operations. Aetherion reads align with stronger EXS and bridge coordination during active cycles.</p>
              <div className="flex gap-3">
                <Button asChild className="bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white">
                  <Link to="/tarot">Open tarot <ArrowRight className="ml-2 h-4 w-4" /></Link>
                </Button>
                <Button asChild variant="outline">
                  <Link to="/p2p/peers">View peers</Link>
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-card/30">
            <CardContent className="space-y-4 p-6">
              <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.25em] text-violet-300">
                <Gauge className="h-4 w-4" /> System rules
              </div>
              <ul className="space-y-3 text-sm text-muted-foreground">
                <li className="flex gap-2"><ShieldCheck className="mt-0.5 h-4 w-4 text-emerald-300" /> Operator trust is weighted by oracle success, not just social chatter.</li>
                <li className="flex gap-2"><Sparkles className="mt-0.5 h-4 w-4 text-violet-300" /> Referrals unlock limited-tier boosts in the active forge lane.</li>
                <li className="flex gap-2"><TrendingUp className="mt-0.5 h-4 w-4 text-amber-300" /> Higher-accuracy users gain stronger pool alignment and cabal visibility.</li>
              </ul>
            </CardContent>
          </Card>
        </section>
      </main>
    </div>
  );
}
