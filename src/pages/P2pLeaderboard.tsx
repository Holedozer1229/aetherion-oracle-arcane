import { Link } from "react-router-dom";
import { ArrowRight, Crown, Flame, Medal, Sparkles, TrendingUp, Trophy, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import GalacticBackground from "@/components/GalacticBackground";

const leaderboard = [
  { rank: 1, name: "Solaria Voss", guild: "Sunforge", boost: "+27%", xp: "96,200" },
  { rank: 2, name: "Forge Nox", guild: "Storm Cartel", boost: "+24%", xp: "89,750" },
  { rank: 3, name: "Caduceus Grid", guild: "Bridge Dockers", boost: "+21%", xp: "83,160" },
  { rank: 4, name: "Void Lantern", guild: "Void Prophets", boost: "+19%", xp: "79,430" },
  { rank: 5, name: "Astra Rune", guild: "Oracle Choir", boost: "+17%", xp: "72,110" },
];

const stats = [
  { label: "Total invite boosts", value: "12.4k", icon: Users },
  { label: "Top forge lane", value: "Sunforge", icon: TrendingUp },
  { label: "Founder tier", value: "840", icon: Crown },
  { label: "Weekly rewards", value: "$48.2k", icon: Trophy },
];

export default function P2pLeaderboardPage() {
  return (
    <div className="relative min-h-screen bg-background text-foreground">
      <GalacticBackground mode="lite" intensity={0.72} />
      <main className="relative z-10 mx-auto max-w-6xl px-5 py-10 sm:py-14">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-amber-300">P2P / leaderboard</div>
            <h1 className="mt-2 font-saga text-4xl sm:text-5xl">Social proof, forged in public.</h1>
          </div>
          <div className="flex gap-3">
            <Button asChild variant="outline">
              <Link to="/p2p">Back to hub</Link>
            </Button>
            <Button asChild className="bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white">
              <Link to="/p2p/join">Join the network <ArrowRight className="ml-2 h-4 w-4" /></Link>
            </Button>
          </div>
        </div>

        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {stats.map(({ label, value, icon: Icon }) => (
            <Card key={label} className="border-border/60 bg-card/30">
              <CardContent className="flex items-center justify-between p-5">
                <div>
                  <div className="font-mono text-[9px] uppercase tracking-[0.25em] text-muted-foreground">{label}</div>
                  <div className="mt-3 font-saga text-2xl text-foreground">{value}</div>
                </div>
                <div className="rounded-lg border border-violet-500/30 bg-violet-500/10 p-2">
                  <Icon className="h-4 w-4 text-violet-300" />
                </div>
              </CardContent>
            </Card>
          ))}
        </section>

        <section className="mt-12 grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
          <Card className="border-border/60 bg-card/30">
            <CardContent className="p-0">
              <div className="flex items-center justify-between border-b border-border/60 px-5 py-4">
                <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.25em] text-violet-300">
                  <Trophy className="h-4 w-4" /> Top referrers
                </div>
                <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">This week</div>
              </div>

              <div className="divide-y divide-border/60">
                {leaderboard.map((entry) => (
                  <div key={entry.rank} className="flex items-center justify-between gap-4 px-5 py-4">
                    <div className="flex items-center gap-4">
                      <div className="flex h-10 w-10 items-center justify-center rounded-full border border-amber-500/30 bg-amber-500/10 font-mono text-xs uppercase tracking-[0.2em] text-amber-300">
                        #{entry.rank}
                      </div>
                      <div>
                        <div className="font-saga text-xl text-foreground">{entry.name}</div>
                        <div className="font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground">{entry.guild}</div>
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="font-mono text-[9px] uppercase tracking-[0.2em] text-emerald-300">Boost</div>
                      <div className="mt-1 text-lg font-semibold text-emerald-200">{entry.boost}</div>
                    </div>

                    <div className="hidden text-right sm:block">
                      <div className="font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground">XP</div>
                      <div className="mt-1 text-lg font-semibold text-foreground">{entry.xp}</div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card className="border-amber-500/30 bg-gradient-to-br from-amber-500/10 via-transparent to-violet-500/10">
            <CardContent className="space-y-5 p-6">
              <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.25em] text-amber-300">
                <Flame className="h-4 w-4" /> Momentum
              </div>
              <h2 className="font-saga text-3xl text-foreground">Your network compounds faster than your wallet.</h2>
              <p className="text-sm text-muted-foreground">
                Every new cast brings another user into the forge. Every new referral adds trust, signal, and founder momentum. The leaderboard is the visible heartbeat of that flywheel.
              </p>

              <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-4">
                <div className="font-mono text-[9px] uppercase tracking-[0.2em] text-emerald-300">Current hot lane</div>
                <div className="mt-2 flex items-center justify-between">
                  <span className="font-saga text-2xl text-foreground">Sunforge</span>
                  <span className="rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2 py-1 text-[9px] uppercase tracking-[0.2em] text-emerald-200">+12% boost</span>
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <Button asChild className="bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white">
                  <Link to="/p2p/join">Copy invite</Link>
                </Button>
                <Button asChild variant="outline">
                  <Link to="/p2p/forge">Open forge</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </section>

        <section className="mt-12 grid gap-4 md:grid-cols-3">
          <Card className="border-border/60 bg-card/30">
            <CardContent className="p-5">
              <Medal className="h-5 w-5 text-violet-300" />
              <div className="mt-4 font-saga text-2xl">Trust tier</div>
              <p className="mt-2 text-sm text-muted-foreground">Referrals turn participation into visible social trust. Users start seeing who is actually moving the signal.</p>
            </CardContent>
          </Card>
          <Card className="border-border/60 bg-card/30">
            <CardContent className="p-5">
              <Sparkles className="h-5 w-5 text-amber-300" />
              <div className="mt-4 font-saga text-2xl">Creative signal</div>
              <p className="mt-2 text-sm text-muted-foreground">This is where oracle identity becomes a competitive edge, not just a gimmick or a lore layer.</p>
            </CardContent>
          </Card>
          <Card className="border-border/60 bg-card/30">
            <CardContent className="p-5">
              <TrendingUp className="h-5 w-5 text-emerald-300" />
              <div className="mt-4 font-saga text-2xl">Growth engine</div>
              <p className="mt-2 text-sm text-muted-foreground">The leaderboard keeps the app active, sticky, and competitive without needing a random token launch to force attention.</p>
            </CardContent>
          </Card>
        </section>
      </main>
    </div>
  );
}
