import { Link } from "react-router-dom";
import { ArrowRight, Copy, Gift, Share2, Sparkles, Star, Users } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import GalacticBackground from "@/components/GalacticBackground";

const defaultRef = "AETHERION-INIT";

export default function P2pJoinPage() {
  const [copied, setCopied] = useState(false);
  const inviteUrl = `${window.location.origin}/auth?ref=${defaultRef}`;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-background text-foreground">
      <GalacticBackground mode="lite" intensity={0.72} />
      <main className="relative z-10 mx-auto max-w-6xl px-5 py-10 sm:py-14">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-violet-300">P2P / join</div>
            <h1 className="mt-2 font-saga text-4xl sm:text-5xl">Bring your cartels to the forge.</h1>
          </div>
          <Button asChild variant="outline">
            <Link to="/p2p">Back to hub</Link>
          </Button>
        </div>

        <section className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <Card className="border-violet-500/30 bg-card/30">
            <CardContent className="space-y-6 p-6 sm:p-8">
              <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/40 bg-amber-500/10 px-3 py-1 text-[10px] uppercase tracking-[0.25em] text-amber-200">
                <Gift className="h-3.5 w-3.5" /> Referral launch
              </div>
              <div>
                <h2 className="font-saga text-3xl text-foreground sm:text-4xl">The fastest growth loop is free tarot + shareable forge invites.</h2>
                <p className="mt-4 text-base text-muted-foreground">
                  New users get a free reading and a recommended forge lane. Existing users earn stronger boosts and founder visibility when their network grows.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-lg border border-violet-500/30 bg-violet-500/10 p-3">
                  <div className="font-mono text-[9px] uppercase tracking-[0.22em] text-violet-200">1. Cast</div>
                  <div className="mt-2 font-saga text-xl">Free reading</div>
                </div>
                <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3">
                  <div className="font-mono text-[9px] uppercase tracking-[0.22em] text-emerald-200">2. Join</div>
                  <div className="mt-2 font-saga text-xl">Forge lane</div>
                </div>
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3">
                  <div className="font-mono text-[9px] uppercase tracking-[0.22em] text-amber-200">3. Refer</div>
                  <div className="mt-2 font-saga text-xl">Earn boost</div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-amber-500/30 bg-gradient-to-br from-amber-500/10 via-transparent to-violet-500/10">
            <CardContent className="space-y-5 p-6 sm:p-8">
              <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.25em] text-amber-300">
                <Share2 className="h-4 w-4" /> Invite code
              </div>
              <div className="rounded-lg border border-border/60 bg-background/60 p-3 font-mono text-sm text-foreground">{defaultRef}</div>

              <div className="rounded-lg border border-violet-500/30 bg-violet-500/10 p-3 text-sm text-violet-100">
                {inviteUrl}
              </div>

              <div className="flex flex-wrap gap-3">
                <Button onClick={copyLink} className="bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white">
                  <Copy className="mr-2 h-4 w-4" /> {copied ? "Copied" : "Copy invite"}
                </Button>
                <Button asChild variant="outline">
                  <Link to="/auth?ref=AETHERION-INIT">Open sign-up <ArrowRight className="ml-2 h-4 w-4" /></Link>
                </Button>
              </div>

              <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-200">
                Referrer reward: +12% boost for both sides for 30 days.
              </div>
            </CardContent>
          </Card>
        </section>

        <section className="mt-12 grid gap-4 md:grid-cols-3">
          <Card className="border-border/60 bg-card/30">
            <CardContent className="p-5">
              <Users className="h-5 w-5 text-violet-300" />
              <div className="mt-4 font-saga text-2xl">Community first</div>
              <p className="mt-2 text-sm text-muted-foreground">No one starts by buying a token. They start by joining a signal network and seeing what their first forge lane looks like.</p>
            </CardContent>
          </Card>
          <Card className="border-border/60 bg-card/30">
            <CardContent className="p-5">
              <Star className="h-5 w-5 text-amber-300" />
              <div className="mt-4 font-saga text-2xl">Founder leverage</div>
              <p className="mt-2 text-sm text-muted-foreground">The top networks unlock private strategy rooms, early access, and higher-trust social status.</p>
            </CardContent>
          </Card>
          <Card className="border-border/60 bg-card/30">
            <CardContent className="p-5">
              <Sparkles className="h-5 w-5 text-emerald-300" />
              <div className="mt-4 font-saga text-2xl">Best growth loop</div>
              <p className="mt-2 text-sm text-muted-foreground">Free value + referral loop + founder upgrades is the clearest path to tournament-scale user growth.</p>
            </CardContent>
          </Card>
        </section>
      </main>
    </div>
  );
}
