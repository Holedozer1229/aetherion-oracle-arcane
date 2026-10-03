import { Link } from "react-router-dom";
import { ArrowRight, Bitcoin, Crown, Gauge, ShieldCheck, Sparkles, TrendingUp, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import GalacticBackground from "@/components/GalacticBackground";

const stages = [
  {
    title: "Cast the oracle",
    body: "A free tarot or dream reading turns into a social signal, not just a one-off result.",
    detail: "People discover a live pool strategy in under 30 seconds.",
  },
  {
    title: "Join a forge",
    body: "The reading routes into an EXS mining or staking strategy tuned for the current signal.",
    detail: "No heavy wallet setup required to start participating.",
  },
  {
    title: "Refer your crew",
    body: "Each invite unlocks shared boosts, leaderboards, and founder-tier access for the top cartels.",
    detail: "The network compounds faster than either platform alone.",
  },
];

const pools = [
  { name: "Sunforge", signal: "Bullish", reward: "+12% boost", description: "Tarot-based buying pressure + staking alignment for fast-moving crypto cycles." },
  { name: "Storm Cartel", signal: "Neutral", reward: "+8% boost", description: "Balanced mining and oracle sharing for steady compounding over the week." },
  { name: "Void Prophets", signal: "Defensive", reward: "+15% boost", description: "Defensive posture, longer streaks, more concentrated insight loops and referrals." },
];

const peers = [
  { name: "The Oracle Choir", members: "1.8k", label: "Sealed readers" },
  { name: "EXS Miners", members: "3.2k", label: "On-chain hashers" },
  { name: "Aether Cartel", members: "840", label: "Founder tier" },
  { name: "Bridge Dockers", members: "620", label: "Cross-chain ops" },
];

export default function P2p() {
  return (
    <div className="relative min-h-screen bg-background text-foreground">
      <GalacticBackground mode="lite" intensity={0.75} />
      <main className="relative z-10 mx-auto max-w-6xl px-5 py-10 sm:py-14">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 rounded-full border border-violet-500/40 bg-violet-500/10 px-3 py-1 text-[10px] uppercase tracking-[0.28em] text-violet-200">
            <Crown className="h-3.5 w-3.5" /> Aetherion × Excalibur P2P
          </div>
          <nav className="flex flex-wrap gap-2 text-xs text-muted-foreground">
            <Link className="hover:text-foreground" to="/p2p/peers">Peers</Link>
            <Link className="hover:text-foreground" to="/p2p/forge">Forge</Link>
            <Link className="hover:text-foreground" to="/p2p/cabal">Cabal</Link>
          </nav>
        </div>

        <section className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
          <div>
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-amber-500/40 bg-amber-500/10 px-3 py-1 text-[10px] uppercase tracking-[0.25em] text-amber-200">
              <Sparkles className="h-3 w-3" /> Social oracle mining
            </div>
            <h1 className="font-saga text-4xl leading-tight sm:text-6xl">
              The oracle <span className="text-violet-300">meets the forge.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base text-muted-foreground sm:text-lg">
              Cast a free tarot reading, discover your mining posture, join a peer network, and grow a crypto ecosystem where prophecy, signal, and yield compound together.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Button asChild className="bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white hover:from-violet-500 hover:to-fuchsia-500">
                <Link to="/tarot?from=p2p">Cast a reading <ArrowRight className="ml-2 h-4 w-4" /></Link>
              </Button>
              <Button asChild variant="outline">
                <Link to="/p2p/peers">Discover peers</Link>
              </Button>
            </div>
            <div className="mt-6 flex flex-wrap gap-6 text-xs uppercase tracking-[0.2em] text-muted-foreground">
              <span>3.2k active miners</span>
              <span>1.8k seal readers</span>
              <span>840 founder cartels</span>
            </div>
          </div>

          <Card className="border-violet-500/30 bg-black/40 shadow-[0_0_40px_-10px_rgba(168,85,247,0.45)]">
            <CardContent className="space-y-4 p-6">
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase tracking-[0.3em] text-violet-300">Live signal</span>
                <span className="rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2 py-1 text-[10px] uppercase tracking-[0.2em] text-emerald-300">Bullish</span>
              </div>
              <div className="space-y-3">
                <div className="flex items-end justify-between">
                  <div>
                    <div className="font-mono text-[10px] uppercase tracking-[0.25em] text-muted-foreground">Suggested stance</div>
                    <div className="mt-2 font-saga text-3xl text-foreground">Sunforge</div>
                  </div>
                  <TrendingUp className="h-8 w-8 text-emerald-300" />
                </div>
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3">
                  <div className="font-mono text-[9px] uppercase tracking-[0.25em] text-amber-300">Reward signal</div>
                  <div className="mt-2 text-2xl font-semibold text-amber-200">+12% pool boost</div>
                </div>
                <p className="text-sm text-muted-foreground">
                  The oracle sees momentum. Move with the crowd via the strong Sunforge lane and share your own pattern with the network.
                </p>
              </div>
            </CardContent>
          </Card>
        </section>

        <section className="mt-16 grid gap-4 md:grid-cols-3">
          {stages.map((stage, index) => (
            <Card key={stage.title} className="border-border/60 bg-card/30 backdrop-blur-sm">
              <CardContent className="space-y-4 p-5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase tracking-[0.28em] text-violet-300">0{index + 1}</span>
                  <Sparkles className="h-4 w-4 text-violet-300" />
                </div>
                <h3 className="font-saga text-2xl text-foreground">{stage.title}</h3>
                <p className="text-sm text-muted-foreground">{stage.body}</p>
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-amber-300/80">{stage.detail}</p>
              </CardContent>
            </Card>
          ))}
        </section>

        <section className="mt-16 grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <div>
            <div className="mb-5 flex items-center gap-2 text-[10px] uppercase tracking-[0.28em] text-violet-300">
              <Gauge className="h-3.5 w-3.5" /> Forge lanes
            </div>
            <div className="space-y-4">
              {pools.map((pool) => (
                <Card key={pool.name} className="border-border/60 bg-card/30">
                  <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-saga text-xl text-foreground">{pool.name}</span>
                        <span className="rounded-full border border-violet-500/40 bg-violet-500/10 px-2 py-0.5 text-[9px] uppercase tracking-[0.2em] text-violet-200">{pool.signal}</span>
                      </div>
                      <p className="mt-2 text-sm text-muted-foreground">{pool.description}</p>
                    </div>
                    <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-right">
                      <div className="font-mono text-[9px] uppercase tracking-[0.2em] text-emerald-300">Reward</div>
                      <div className="text-lg font-semibold text-emerald-200">{pool.reward}</div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-5 flex items-center gap-2 text-[10px] uppercase tracking-[0.28em] text-amber-300">
              <Users className="h-3.5 w-3.5" /> Network snapshot
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {peers.map((peer) => (
                <Card key={peer.name} className="border-border/60 bg-card/30">
                  <CardContent className="p-4">
                    <div className="font-mono text-[9px] uppercase tracking-[0.25em] text-muted-foreground">{peer.label}</div>
                    <div className="mt-3 font-saga text-2xl text-foreground">{peer.members}</div>
                    <div className="text-sm text-muted-foreground">{peer.name}</div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        <section className="mt-16 rounded-2xl border border-amber-500/30 bg-gradient-to-br from-amber-500/10 via-transparent to-violet-500/10 p-6 sm:p-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.25em] text-amber-300">
                <ShieldCheck className="h-3.5 w-3.5" /> Honest growth loop
              </div>
              <h2 className="mt-3 font-saga text-3xl text-foreground">A system built to convert curiosity into community.</h2>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button asChild variant="outline">
                <Link to="/p2p/forge">Open forge</Link>
              </Button>
              <Button asChild className="bg-amber-500/20 text-amber-200 hover:bg-amber-500/30">
                <Link to="/p2p/cabal">Enter cabal</Link>
              </Button>
            </div>
          </div>
        </section>

        <section className="mt-16 grid gap-4 md:grid-cols-3">
          <Card className="border-border/60 bg-card/30">
            <CardContent className="p-5">
              <Bitcoin className="h-5 w-5 text-amber-300" />
              <div className="mt-4 font-saga text-2xl text-foreground">BTC-aware</div>
              <p className="mt-2 text-sm text-muted-foreground">Aetherion learns from bitcoin and macro sentiment, then tailors the signal for the next move.</p>
            </CardContent>
          </Card>
          <Card className="border-border/60 bg-card/30">
            <CardContent className="p-5">
              <Users className="h-5 w-5 text-violet-300" />
              <div className="mt-4 font-saga text-2xl text-foreground">Peer-driven</div>
              <p className="mt-2 text-sm text-muted-foreground">Miners, readers, and founders compound their signal through trusted networks built around reward and reputation.</p>
            </CardContent>
          </Card>
          <Card className="border-border/60 bg-card/30">
            <CardContent className="p-5">
              <TrendingUp className="h-5 w-5 text-emerald-300" />
              <div className="mt-4 font-saga text-2xl text-foreground">Referral-scaled</div>
              <p className="mt-2 text-sm text-muted-foreground">The fastest growth engine is not a token drop — it is a community that turns every new person into a lift for everyone.</p>
            </CardContent>
          </Card>
        </section>
      </main>
    </div>
  );
}
