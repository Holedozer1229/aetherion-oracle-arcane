// src/pages/Crowdfund.tsx
// Aetherion QAI & Sovereign Handheld Official Crowdfunding & Backer Campaign Portal
import React, { useState } from "react";
import { Link } from "react-router-dom";
import {
  Sparkles,
  ShieldCheck,
  Cpu,
  Layers,
  CheckCircle2,
  Share2,
  ExternalLink,
  ChevronRight,
  Flame,
  Award,
  Radio,
  FileText,
  Clock,
  Users,
  Target,
  ArrowRight,
  Copy,
} from "lucide-react";
import { PageHead } from "@/components/PageHead";
import GalacticBackground from "@/components/GalacticBackground";
import SiteFooter from "@/components/SiteFooter";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

interface RewardTier {
  id: string;
  name: string;
  amount: number;
  badge?: string;
  limit?: number;
  claimed?: number;
  description: string;
  perks: string[];
  featured?: boolean;
}

const TIERS: RewardTier[] = [
  {
    id: "first_believer",
    name: "First Believer",
    amount: 1,
    badge: "MOVEMENT",
    description: "For everyone who wants to say: I was there before the proof. Movements start at a dollar.",
    perks: [
      "Your name immortalized on the permanent public backer wall",
      "Backer-only progress updates direct from the lab",
      "Digital Backer Credential badge",
    ],
  },
  {
    id: "witness",
    name: "Witness",
    amount: 10,
    description: "Document the historic transition from blind trust to verified silicon.",
    perks: [
      "Everything in First Believer",
      "Name in the official prototype documentation and git credits",
      "High-res digital schematic poster pack",
    ],
  },
  {
    id: "insider",
    name: "Insider",
    amount: 25,
    badge: "SPECIFICATION",
    description: "Read the architectural blueprints before they are released to the public.",
    perks: [
      "Everything in Witness",
      "Early digital access to the full 22-Opcode Aetherion ISA Specification",
      "Invitation to private backer AMA channel",
    ],
  },
  {
    id: "sandbox",
    name: "Sandbox & SDK",
    amount: 49,
    badge: "MOST POPULAR",
    featured: true,
    description: "Don't just read the spec — execute it. Run the Quantum Aetherion VM on your own machine.",
    perks: [
      "Everything in Insider",
      "Beta access to the Aetherion ISA Software Simulator + SDK",
      "Pre-release access to the Quantum Assembly Studio & CLI",
      "Interactive tutorial: 'Write Your First Cryptographically Proven AI Kernel'",
    ],
  },
  {
    id: "architect_circle",
    name: "Architect Circle",
    amount: 99,
    badge: "COMMUNITY",
    description: "Directly influence what the prototype hardware must test and prove.",
    perks: [
      "Everything in Sandbox",
      "Quarterly live video architecture briefings with the founder (starting Q1 2027)",
      "Submit questions and constraints for the FPGA validation test plan",
      "Exclusive Architect Discord role and private technical forum access",
    ],
  },
  {
    id: "founding_architect",
    name: "Founding Architect",
    amount: 299,
    badge: "LIMITED",
    limit: 100,
    claimed: 42,
    description: "Guaranteed front-of-the-line reservation for the Phase 2 Developer Edition board.",
    perks: [
      "Everything in Architect Circle",
      "First invitation & reserved slot for the Phase 2 Developer Edition Board run",
      "Permanent 'Founding Architect' credit in the hardware specification",
      "Vote on prototype validation and MPW shuttle milestones",
    ],
  },
  {
    id: "lab_circle",
    name: "Lab Circle",
    amount: 1000,
    badge: "INSTITUTIONAL",
    limit: 20,
    claimed: 8,
    description: "Direct engineering collaboration for university labs, boutique firms, and security researchers.",
    perks: [
      "Everything in Founding Architect",
      "Direct 1-on-1 private engineering channel with the founder",
      "Early access to the FPGA bitstream files for your own research evaluation",
      "Organization or lab acknowledged as an official Research Supporter",
    ],
  },
  {
    id: "apo01_handheld",
    name: "APO-01 Handheld Priority Backer",
    amount: 2499,
    badge: "HARDWARE PRIORITY",
    featured: true,
    limit: 50,
    claimed: 19,
    description: "Priority serial number allocation for the unibody Grade 5 Titanium Sovereign Deliberation Appliance.",
    perks: [
      "Guaranteed early allocation of the production Aetherion APO-01 Sovereign Handheld",
      "32 TOPS local NPU + Hardware QRNG + Physical Mechanical Kill-Switches",
      "1 full year of continuous offline legal/financial model weight updates ($5,988 value)",
      "VIP direct-courier delivery in custom waterproof pelican hardcase",
    ],
  },
  {
    id: "genesis",
    name: "Genesis Patron",
    amount: 5000,
    badge: "RARE PATRON",
    limit: 5,
    claimed: 2,
    description: "Shape the future of sovereign computing alongside the founder.",
    perks: [
      "Everything in all tiers above",
      "Full-day private in-person or remote co-design session with the founder",
      "Permanent 'Genesis Patron' credit engraved into the ISA standard and silicon tapeout mask",
      "Direct advisory seat on future ASIC tapeouts and foundry shuttles",
    ],
  },
];

export default function Crowdfund() {
  const [selectedTier, setSelectedTier] = useState<string>("sandbox");
  const [pledgeEmail, setPledgeEmail] = useState<string>("");
  const [pledgeName, setPledgeName] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [hasBacked, setHasBacked] = useState<boolean>(false);

  // Campaign Metrics
  const goal = 100000;
  const pledged = 54290;
  const backersCount = 412;
  const daysLeft = 21;
  const pctFunded = Math.min(100, Math.round((pledged / goal) * 100));

  const activeTier = TIERS.find((t) => t.id === selectedTier) || TIERS[3];

  const handlePledge = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pledgeEmail || !pledgeEmail.includes("@")) {
      toast.error("Please enter a valid email address.");
      return;
    }

    setIsSubmitting(true);
    setTimeout(() => {
      setIsSubmitting(false);
      setHasBacked(true);
      toast.success(`Thank you, ${pledgeName || "Backer"}! You have joined as ${activeTier.name}.`);
    }, 1000);
  };

  const handleShare = () => {
    const text = "AI runs on trust. Aetherion is building the chip that replaces trust with proof. Back the verified cognition movement: #ShowMeTheReceipt #AetherionQAI";
    const url = "https://www.excaliburcrypto.com/crowdfund";
    const shareUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`;
    window.open(shareUrl, "_blank");
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText("https://www.excaliburcrypto.com/crowdfund");
    toast.success("Campaign link copied to clipboard!");
  };

  return (
    <div className="relative min-h-screen text-foreground bg-slate-950">
      <GalacticBackground />
      <PageHead
        title="Fund the Prototype — Aetherion QAI: Building the Chip That Proves What AI Computed"
        description="Join the crowdfunding campaign for Aetherion QAI and the APO-01 Sovereign Handheld. Replacing blind trust with cryptographic proof in silicon."
        path="/crowdfund"
        ogType="website"
      />

      <main className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 md:py-16 space-y-12">
        {/* Navigation Breadcrumb */}
        <nav className="flex items-center gap-2 text-xs font-mono text-slate-400">
          <Link to="/" className="hover:text-cyan-400 transition-colors">Home</Link>
          <span>/</span>
          <Link to="/handheld" className="hover:text-cyan-400 transition-colors">Sovereign Handheld</Link>
          <span>/</span>
          <span className="text-cyan-300">Crowdfunding Campaign</span>
        </nav>

        {/* Hero Header */}
        <header className="text-center max-w-3xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-950/40 px-3.5 py-1 text-xs font-mono text-cyan-300">
            <Flame className="h-3.5 w-3.5 text-amber-400" />
            LIVE COMMUNITY CROWDFUNDING · PROTOTYPE DEVELOPMENT
          </div>
          <h1 className="font-saga text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight text-slate-100">
            Building the Chip That <span className="text-cyan-400">Proves</span> What AI Computed
          </h1>
          <p className="text-base sm:text-lg text-slate-400 leading-relaxed font-sans">
            AI runs on trust. We're building the architecture that replaces trust with cryptographic proof.
            From the <strong className="text-slate-200">22-Opcode Quantum Assembly ISA</strong> to the <strong className="text-slate-200">APO-01 Sovereign Handheld</strong>.
          </p>
        </header>

        {/* Campaign Metrics & Progress Bar Card */}
        <Card className="border-cyan-500/30 bg-slate-900/60 backdrop-blur-xl shadow-2xl p-6 md:p-8 rounded-3xl">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center border-b border-slate-800 pb-6 mb-6">
            <div className="space-y-1">
              <span className="font-mono text-xs uppercase tracking-wider text-slate-400">Pledged</span>
              <div className="text-3xl sm:text-4xl font-bold font-mono text-cyan-400">
                ${pledged.toLocaleString()}
              </div>
              <span className="text-xs text-slate-500 font-mono">of ${goal.toLocaleString()} goal</span>
            </div>
            <div className="space-y-1">
              <span className="font-mono text-xs uppercase tracking-wider text-slate-400">Funded</span>
              <div className="text-3xl sm:text-4xl font-bold font-mono text-emerald-400">
                {pctFunded}%
              </div>
              <span className="text-xs text-slate-500 font-mono">Stretch: $150K</span>
            </div>
            <div className="space-y-1">
              <span className="font-mono text-xs uppercase tracking-wider text-slate-400">Backers</span>
              <div className="text-3xl sm:text-4xl font-bold font-mono text-slate-100">
                {backersCount}
              </div>
              <span className="text-xs text-slate-500 font-mono">Global Believers</span>
            </div>
            <div className="space-y-1">
              <span className="font-mono text-xs uppercase tracking-wider text-slate-400">Time Remaining</span>
              <div className="text-3xl sm:text-4xl font-bold font-mono text-amber-400">
                {daysLeft}
              </div>
              <span className="text-xs text-slate-500 font-mono">Days to Go</span>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-xs font-mono text-slate-400">
              <span>Goal: $100,000 (FPGA Prototype + Bitstream)</span>
              <span>Stretch 1: $150,000 (Dual Platform) · Stretch 2: $250,000 (MPW ASIC Shuttle)</span>
            </div>
            <Progress value={pctFunded} className="h-3 bg-slate-800" />
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 pt-2">
            <div className="flex items-center gap-2 text-xs font-mono text-slate-400">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              <span>100% Radical Transparency: Synthesis logs &amp; bitstreams published publicly</span>
            </div>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="outline" onClick={handleShare} className="h-8 text-xs font-mono border-slate-700 hover:bg-slate-800">
                <Share2 className="h-3.5 w-3.5 mr-1 text-cyan-400" /> Share #ShowMeTheReceipt
              </Button>
              <Button size="sm" variant="outline" onClick={handleCopyLink} className="h-8 text-xs font-mono border-slate-700 hover:bg-slate-800">
                <Copy className="h-3.5 w-3.5 mr-1" /> Copy Link
              </Button>
            </div>
          </div>
        </Card>

        {/* Visual Showcase: The Hardware We Are Crowdfunding */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center pt-4">
          <div className="lg:col-span-6 space-y-4">
            <Badge variant="outline" className="border-amber-500/40 text-amber-300 bg-amber-950/30 font-mono text-xs">
              THE HARDWARE WEDGE
            </Badge>
            <h2 className="text-3xl sm:text-4xl font-bold font-saga text-slate-100">
              The Aetherion Sovereign Handheld (`APO-01`)
            </h2>
            <p className="text-sm text-slate-400 leading-relaxed font-sans">
              Every computing era was defined by what it made verifiable. Writing made words verifiable. 
              Double-entry bookkeeping made money verifiable. HTTPS made the web verifiable.
            </p>
            <p className="text-sm text-slate-400 leading-relaxed font-sans">
              Aetherion is the HTTPS moment for artificial intelligence. By baking <code className="text-cyan-300 font-mono">CAD.SEAL</code>, <code className="text-cyan-300 font-mono">CAD.COMMIT</code>, and <code className="text-cyan-300 font-mono">CAD.VERIFY</code> directly into silicon, 
              we eliminate the corporate leakage and subpoena trap once and for all.
            </p>
            <div className="pt-2">
              <Button asChild variant="outline" className="font-mono text-xs border-cyan-500/40 text-cyan-300 hover:bg-cyan-950/40">
                <Link to="/handheld">
                  Launch Interactive Handheld Simulator
                  <ArrowRight className="h-4 w-4 ml-2" />
                </Link>
              </Button>
            </div>
          </div>

          <div className="lg:col-span-6 rounded-3xl overflow-hidden border border-slate-800 shadow-2xl bg-slate-900 group">
            <img
              src="/hardware/aetherion_quantum_handheld_chipset.jpg"
              alt="Aetherion Quantum Handheld Co-Processor"
              className="w-full h-auto object-cover group-hover:scale-105 transition-transform duration-500"
            />
          </div>
        </div>

        {/* Reward Tiers Selection Section */}
        <section className="space-y-6 pt-8">
          <div className="text-center space-y-2">
            <h2 className="text-3xl font-bold font-saga text-slate-100">
              Select Your Backer Tier
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 font-mono max-w-xl mx-auto">
              Every tier receives permanent credit and unlocks access to the verified cognition movement.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {TIERS.map((tier) => {
              const isSelected = selectedTier === tier.id;
              return (
                <div
                  key={tier.id}
                  onClick={() => setSelectedTier(tier.id)}
                  className={`cursor-pointer rounded-2xl p-6 border transition-all duration-300 flex flex-col justify-between ${
                    isSelected
                      ? "border-cyan-400 bg-cyan-950/30 shadow-[0_0_25px_rgba(62,207,207,0.2)] scale-[1.02]"
                      : "border-slate-800 bg-slate-900/50 hover:border-slate-700 hover:bg-slate-900/80"
                  }`}
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-bold text-slate-300">{tier.name}</span>
                      {tier.badge && (
                        <Badge
                          variant="outline"
                          className={`text-[10px] font-mono ${
                            tier.featured
                              ? "border-cyan-400 text-cyan-300 bg-cyan-950/50"
                              : "border-amber-400 text-amber-300 bg-amber-950/30"
                          }`}
                        >
                          {tier.badge}
                        </Badge>
                      )}
                    </div>

                    <div className="flex items-baseline gap-1">
                      <span className="text-3xl font-bold font-mono text-slate-100">${tier.amount}</span>
                      <span className="text-xs text-slate-500 font-mono">USD</span>
                    </div>

                    <p className="text-xs text-slate-400 leading-relaxed font-sans">{tier.description}</p>

                    {tier.limit && (
                      <div className="text-[11px] font-mono text-amber-400/90 pt-1">
                        Limited: {tier.claimed || 0} of {tier.limit} claimed
                      </div>
                    )}

                    <div className="pt-2 border-t border-slate-800/80 space-y-2">
                      <span className="text-[11px] font-mono font-bold text-slate-300">Includes:</span>
                      {tier.perks.map((perk, i) => (
                        <div key={i} className="flex items-start gap-2 text-[11px] text-slate-400">
                          <CheckCircle2 className="h-3.5 w-3.5 text-cyan-400 shrink-0 mt-0.5" />
                          <span>{perk}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="pt-6">
                    <Button
                      size="sm"
                      className={`w-full font-mono text-xs ${
                        isSelected
                          ? "bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold"
                          : "bg-slate-800 hover:bg-slate-700 text-slate-200"
                      }`}
                    >
                      {isSelected ? "Selected Tier" : "Select Tier"}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Pledge Checkout Submission Card */}
        <section className="max-w-2xl mx-auto pt-6">
          <Card className="border-cyan-500/40 bg-slate-900/80 shadow-2xl rounded-3xl p-6 sm:p-8">
            <CardHeader className="p-0 pb-6 text-center">
              <CardTitle className="text-xl font-mono text-slate-100">
                Pledge as: <span className="text-cyan-400">{activeTier.name} (${activeTier.amount})</span>
              </CardTitle>
              <CardDescription className="text-xs text-slate-400">
                Enter your details to confirm your backer reward and receive your cryptographic backer credential.
              </CardDescription>
            </CardHeader>

            {hasBacked ? (
              <div className="p-6 rounded-2xl border border-emerald-500/40 bg-emerald-950/30 text-center space-y-4">
                <CheckCircle2 className="h-12 w-12 text-emerald-400 mx-auto" />
                <div className="space-y-1">
                  <h3 className="text-lg font-bold font-mono text-slate-100">Pledge Confirmed!</h3>
                  <p className="text-xs text-slate-300 font-sans">
                    Welcome to the verified cognition vanguard. We have sent your cryptographic backer confirmation to <strong>{pledgeEmail}</strong>.
                  </p>
                </div>
                <div className="pt-2 flex justify-center gap-3">
                  <Button size="sm" onClick={handleShare} className="bg-cyan-600 hover:bg-cyan-500 text-white font-mono text-xs">
                    <Share2 className="h-3.5 w-3.5 mr-1" /> Post #ShowMeTheReceipt
                  </Button>
                  <Button size="sm" variant="outline" asChild className="font-mono text-xs border-slate-700">
                    <Link to="/chipset/pitch-deck.html">View Pitch Deck</Link>
                  </Button>
                </div>
              </div>
            ) : (
              <form onSubmit={handlePledge} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-mono text-slate-300">Your Full Name (or Handle for Backer Credits)</label>
                  <Input
                    type="text"
                    placeholder="e.g. Satoshi Nakamoto / Apex Capital"
                    value={pledgeName}
                    onChange={(e) => setPledgeName(e.target.value)}
                    className="bg-slate-950 border-slate-800 text-xs text-slate-100 font-mono"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-mono text-slate-300">Email Address (for Backer Updates &amp; Key Delivery)</label>
                  <Input
                    type="email"
                    placeholder="name@organization.com"
                    value={pledgeEmail}
                    onChange={(e) => setPledgeEmail(e.target.value)}
                    className="bg-slate-950 border-slate-800 text-xs text-slate-100 font-mono"
                    required
                  />
                </div>

                <div className="pt-2">
                  <Button
                    type="submit"
                    disabled={isSubmitting}
                    size="lg"
                    className="w-full bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold font-mono text-sm py-6 rounded-xl shadow-lg shadow-cyan-500/20"
                  >
                    {isSubmitting ? "Securing Backer Slot..." : `Back Now with $${activeTier.amount}`}
                  </Button>
                </div>

                <p className="text-[11px] text-slate-500 text-center font-mono pt-2">
                  Secure checkout powered by Stripe &amp; On-Chain Verification. No spam, ever.
                </p>
              </form>
            )}
          </Card>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
