import { Link } from "react-router-dom";
import { ArrowUpRight, Search, ShieldCheck, Sparkles, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import GalacticBackground from "@/components/GalacticBackground";

const peers = [
  { name: "Solaria Voss", role: "Sealed oracle", tag: "Tarot + BTC", stat: "84% read accuracy" },
  { name: "Forge Nox", role: "Pool captain", tag: "EXS miner", stat: "1.4x referral boost" },
  { name: "Caduceus Grid", role: "Bridge operator", tag: "Cross-chain", stat: "18 ops this week" },
  { name: "Void Lantern", role: "Founders circle", tag: "Cabal", stat: "Top 50" },
];

export default function P2pPeersPage() {
  return (
    <div className="relative min-h-screen bg-background text-foreground">
      <GalacticBackground mode="lite" intensity={0.7} />
      <main className="relative z-10 mx-auto max-w-6xl px-5 py-10 sm:py-14">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-violet-300">P2P / peers</div>
            <h1 className="mt-2 font-saga text-4xl sm:text-5xl">Find your cartel.</h1>
          </div>
          <Button asChild variant="outline">
            <Link to="/p2p">Back to hub</Link>
          </Button>
        </div>

        <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-violet-500/30 bg-violet-500/10 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3 text-sm text-muted-foreground">
            <Search className="h-4 w-4 text-violet-300" />
            Search by role, signal, or pool affinity
          </div>
          <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-violet-200">Live network: 3,249 peers</div>
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {peers.map((peer) => (
            <Card key={peer.name} className="border-border/60 bg-card/30">
              <CardContent className="space-y-4 p-5">
                <div className="flex items-center justify-between">
                  <div className="h-10 w-10 rounded-full border border-violet-500/40 bg-violet-500/10" />
                  <span className="rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2 py-1 text-[9px] uppercase tracking-[0.2em] text-emerald-200">{peer.tag}</span>
                </div>
                <div>
                  <div className="font-saga text-2xl text-foreground">{peer.name}</div>
                  <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">{peer.role}</div>
                </div>
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-200">{peer.stat}</div>
                <Button asChild size="sm" variant="outline" className="w-full">
                  <Link to="/p2p/forge">
                    View signal <ArrowUpRight className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>

        <section className="mt-10 grid gap-4 md:grid-cols-3">
          <Card className="border-border/60 bg-card/30">
            <CardContent className="p-5">
              <Sparkles className="h-5 w-5 text-violet-300" />
              <div className="mt-3 font-saga text-2xl">#1 signal</div>
              <p className="mt-2 text-sm text-muted-foreground">Most trusted tarot predictors rise fastest in the social loop and capture referral boosts.</p>
            </CardContent>
          </Card>
          <Card className="border-border/60 bg-card/30">
            <CardContent className="p-5">
              <ShieldCheck className="h-5 w-5 text-emerald-300" />
              <div className="mt-3 font-saga text-2xl">Honest scores</div>
              <p className="mt-2 text-sm text-muted-foreground">Peer reputation is anchored to verified results, not empty hype or vanity signals.</p>
            </CardContent>
          </Card>
          <Card className="border-border/60 bg-card/30">
            <CardContent className="p-5">
              <Users className="h-5 w-5 text-amber-300" />
              <div className="mt-3 font-saga text-2xl">Group loops</div>
              <p className="mt-2 text-sm text-muted-foreground">Cartels win by combining social trust, mining action, and shared referral uplift.</p>
            </CardContent>
          </Card>
        </section>
      </main>
    </div>
  );
}
