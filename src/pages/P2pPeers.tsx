import { Link } from "react-router-dom";
import { ArrowRight, Crown, ShieldCheck, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import GalacticBackground from "@/components/GalacticBackground";

const cabal = [
  { title: "Founders circle", body: "Top 50 users or founders get the highest trust tier and weekly private strategy rooms." },
  { title: "Private oracle rooms", body: "Signal-only spaces for advanced readers, validators, and pool managers." },
  { title: "Reward locks", body: "Boosted reward shares and early access to founder offers, bridge events, and upgrade windows." },
];

export default function P2pCabalPage() {
  return (
    <div className="relative min-h-screen bg-background text-foreground">
      <GalacticBackground mode="lite" intensity={0.8} />
      <main className="relative z-10 mx-auto max-w-6xl px-5 py-10 sm:py-14">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-amber-300">P2P / cabal</div>
            <h1 className="mt-2 font-saga text-4xl sm:text-5xl">The founders cartel.</h1>
          </div>
          <Button asChild variant="outline">
            <Link to="/p2p">Back to hub</Link>
          </Button>
        </div>

        <section className="rounded-2xl border border-amber-500/30 bg-gradient-to-br from-amber-500/10 via-transparent to-violet-500/10 p-6 sm:p-8">
          <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.28em] text-amber-300">
            <Crown className="h-4 w-4" /> Founders tier
          </div>
          <h2 className="mt-3 max-w-3xl font-saga text-3xl sm:text-4xl">A lean, strategic core that turns signal into leverage.</h2>
          <p className="mt-4 max-w-2xl text-muted-foreground">The cabal is where the best insights meet the strongest network effects. It is smaller, sharper, and structured for faster coordination than the general appeal layer.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild className="bg-gradient-to-r from-amber-500/80 to-violet-600 text-white">
              <Link to="/founder-bootstrap">Go to founder bootstrap <ArrowRight className="ml-2 h-4 w-4" /></Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/p2p/forge">Review strategies</Link>
            </Button>
          </div>
        </section>

        <section className="mt-10 grid gap-4 md:grid-cols-3">
          {cabal.map((item) => (
            <Card key={item.title} className="border-border/60 bg-card/30">
              <CardContent className="space-y-4 p-5">
                <Sparkles className="h-5 w-5 text-amber-300" />
                <div className="font-saga text-2xl text-foreground">{item.title}</div>
                <p className="text-sm text-muted-foreground">{item.body}</p>
              </CardContent>
            </Card>
          ))}
        </section>

        <section className="mt-10 grid gap-4 md:grid-cols-2">
          <Card className="border-border/60 bg-card/30">
            <CardContent className="p-5">
              <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.25em] text-violet-300"><ShieldCheck className="h-4 w-4" /> Why it matters</div>
              <p className="mt-3 text-sm text-muted-foreground">This is the layer that converts attention into durable trust. Founders get a direct line to strategy calls, private oracle rooms, and the higher-value signal loops.</p>
            </CardContent>
          </Card>
          <Card className="border-border/60 bg-card/30">
            <CardContent className="p-5">
              <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.25em] text-amber-300"><Crown className="h-4 w-4" /> Incentive</div>
              <p className="mt-3 text-sm text-muted-foreground">The cabal earns stronger rewards, earlier access windows, and a bigger share of the referral flywheel than standard users.</p>
            </CardContent>
          </Card>
        </section>
      </main>
    </div>
  );
}
