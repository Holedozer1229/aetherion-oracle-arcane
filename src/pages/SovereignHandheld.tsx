// src/pages/SovereignHandheld.tsx
// Dedicated Product Page & Interactive Testbench for Aetherion Sovereign Handheld (APO-01)
import React from "react";
import { Link } from "react-router-dom";
import {
  ShieldCheck,
  Cpu,
  Layers,
  Download,
  ExternalLink,
  ChevronRight,
  Sparkles,
  Lock,
  ArrowRight,
  Radio,
  Building2,
  FileText,
} from "lucide-react";
import { PageHead } from "@/components/PageHead";
import GalacticBackground from "@/components/GalacticBackground";
import SiteFooter from "@/components/SiteFooter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SovereignHandheldSimulator } from "@/components/handheld/SovereignHandheldSimulator";

export default function SovereignHandheld() {
  return (
    <div className="relative min-h-screen text-foreground bg-slate-950">
      <GalacticBackground />
      <PageHead
        title="Aetherion APO-01 Sovereign Handheld — Air-Gapped Deliberation Appliance"
        description="The world's first zero-leakage sovereign deliberation appliance. Grade 5 Titanium unibody, mechanical kill switches, 32 TOPS local NPU, and hardware Merkle audit receipts."
        path="/handheld"
        ogType="product"
      />

      <main className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 md:py-16 space-y-12">
        {/* Navigation Breadcrumb */}
        <nav className="flex items-center gap-2 text-xs font-mono text-slate-400">
          <Link to="/" className="hover:text-cyan-400 transition-colors">Home</Link>
          <span>/</span>
          <Link to="/enterprise/portal" className="hover:text-cyan-400 transition-colors">Enterprise</Link>
          <span>/</span>
          <span className="text-cyan-300">Sovereign Handheld (APO-01)</span>
        </nav>

        {/* Hero Header */}
        <header className="text-center max-w-3xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-950/40 px-3.5 py-1 text-xs font-mono text-cyan-300">
            <Radio className="h-3.5 w-3.5 text-amber-400" />
            SOVEREIGN HARDWARE CLASS · ZERO-LEAKAGE APPLIANCE
          </div>
          <h1 className="font-saga text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight text-slate-100">
            AETHERION <span className="text-cyan-400">APO-01</span>
          </h1>
          <p className="text-base sm:text-lg text-slate-400 leading-relaxed font-sans">
            Engineered exclusively for <strong className="text-slate-200">M&amp;A Dealmakers, Private Equity Partners, and Corporate Boards</strong>.
            Zero cloud connections, physical mechanical cutoff switches, and an air-gapped 32 TOPS neural processor.
          </p>
        </header>

        {/* Hardware Visual Renders Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
          <div className="relative rounded-2xl overflow-hidden border border-slate-800 shadow-2xl bg-slate-900 group">
            <img
              src="/hardware/aetherion_lex_handheld_executive.jpg"
              alt="Aetherion Lex Executive Handheld"
              className="w-full h-auto object-cover group-hover:scale-105 transition-transform duration-500"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-transparent opacity-80" />
            <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between">
              <div>
                <span className="font-mono text-xs font-bold text-slate-100">Aetherion Lex Executive</span>
                <p className="font-mono text-[11px] text-slate-400">Grade 5 Titanium · Dual Mechanical Kill-Switches</p>
              </div>
              <Badge className="bg-cyan-600/80 font-mono text-xs">$2,499</Badge>
            </div>
          </div>

          <div className="relative rounded-2xl overflow-hidden border border-slate-800 shadow-2xl bg-slate-900 group">
            <img
              src="/hardware/aetherion_pocket_oracle_handheld.jpg"
              alt="Aetherion Pocket Oracle Field Device"
              className="w-full h-auto object-cover group-hover:scale-105 transition-transform duration-500"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-transparent opacity-80" />
            <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between">
              <div>
                <span className="font-mono text-xs font-bold text-slate-100">Aetherion Pocket Oracle (APO-01)</span>
                <p className="font-mono text-[11px] text-slate-400">Integrated Faraday Shield · QRNG Quantum Entropy</p>
              </div>
              <Badge className="bg-amber-600/80 font-mono text-xs">PRE-ORDER</Badge>
            </div>
          </div>
        </div>

        {/* Interactive Device Simulator Section */}
        <section className="space-y-4 pt-6">
          <div className="text-center space-y-1">
            <h2 className="text-2xl font-bold font-mono text-slate-100 tracking-wider">
              INTERACTIVE DEVICE TESTBENCH
            </h2>
            <p className="text-xs text-slate-400 font-mono">
              Toggle the physical kill switches, inspect hardware telemetry, and execute local offline deliberator turns.
            </p>
          </div>

          <SovereignHandheldSimulator />
        </section>

        {/* Commercial Specifications & Enterprise Retainer Breakdown */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-8">
          <div className="p-6 rounded-2xl border border-slate-800 bg-slate-900/40 space-y-3">
            <div className="h-10 w-10 rounded-xl bg-cyan-950 border border-cyan-500/40 flex items-center justify-center text-cyan-400">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <h3 className="font-mono font-bold text-slate-100 text-sm">Physical Isolation Guarantee</h3>
            <p className="text-xs text-slate-400 leading-relaxed font-sans">
              Mechanical slide switches directly cut power gates to microphones and RF transceivers. 
              Subpoena-proof and immune to remote Pegasus or zero-click exploits.
            </p>
          </div>

          <div className="p-6 rounded-2xl border border-slate-800 bg-slate-900/40 space-y-3">
            <div className="h-10 w-10 rounded-xl bg-amber-950 border border-amber-500/40 flex items-center justify-center text-amber-400">
              <Cpu className="h-5 w-5" />
            </div>
            <h3 className="font-mono font-bold text-slate-100 text-sm">32 TOPS Localized NPU</h3>
            <p className="text-xs text-slate-400 leading-relaxed font-sans">
              Runs quantized legal and financial reasoning models directly in a 32 GB LPDDR5x encrypted enclave. 
              No weights, tokens, or queries ever cross external network interfaces.
            </p>
          </div>

          <div className="p-6 rounded-2xl border border-slate-800 bg-slate-900/40 space-y-3">
            <div className="h-10 w-10 rounded-xl bg-violet-950 border border-violet-500/40 flex items-center justify-center text-violet-400">
              <Layers className="h-5 w-5" />
            </div>
            <h3 className="font-mono font-bold text-slate-100 text-sm">Turn-by-Turn Merkle Audit</h3>
            <p className="text-xs text-slate-400 leading-relaxed font-sans">
              Every query and response generates a SHA-256 Merkle certificate verifying fiduciary diligence and 
              board compliance under Delaware § 141(a).
            </p>
          </div>
        </section>

        {/* Enterprise Procurement Call to Action */}
        <section className="p-8 rounded-3xl border border-cyan-500/30 bg-gradient-to-br from-slate-900 via-slate-950 to-cyan-950/30 text-center space-y-6">
          <div className="max-w-2xl mx-auto space-y-3">
            <h2 className="text-3xl font-bold font-saga text-slate-100">
              Deploy Sovereign Intelligence to Your Deal Team
            </h2>
            <p className="text-sm text-slate-400">
              Pilot batches of the APO-01 Sovereign Handheld are currently being allocated to select M&amp;A chambers, 
              private equity firms, and corporate boards.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            <Button asChild size="lg" className="bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold font-mono px-8 rounded-xl shadow-lg shadow-cyan-500/20">
              <Link to="/enterprise/portal">
                Order APO-01 Units ($2,499)
                <ArrowRight className="h-4 w-4 ml-2" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg" className="border-slate-700 hover:bg-slate-800 font-mono text-slate-300 rounded-xl">
              <Link to="/chipset/pitch-deck.html">
                <FileText className="h-4 w-4 mr-2" />
                View Investor Pitch Deck
              </Link>
            </Button>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
