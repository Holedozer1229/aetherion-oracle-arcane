import React, { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { getUserMemory, saveUserMemory } from "@/lib/userMemory";
import {
  Sparkles,
  ArrowRight,
  ShieldCheck,
  Brain,
  Bot,
  Zap,
  Check,
  Compass,
} from "lucide-react";

interface UserOnboardingModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenPaywall?: () => void;
}

export const UserOnboardingModal: React.FC<UserOnboardingModalProps> = ({
  open,
  onOpenChange,
  onOpenPaywall,
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [name, setName] = useState("");
  const [persona, setPersona] = useState("sovereign-r1");

  useEffect(() => {
    const mem = getUserMemory();
    setName(mem.profile.name || "Sovereign Seeker");
    setPersona(mem.preferences.persona || "sovereign-r1");
  }, [open]);

  const handleFinish = () => {
    saveUserMemory({
      profile: {
        ...getUserMemory().profile,
        name: name.trim() || "Sovereign Seeker",
      },
      preferences: {
        ...getUserMemory().preferences,
        persona,
      },
    });
    localStorage.setItem("aetherion_onboarded", "true");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg bg-[#0a0f1e] border border-cyan-500/40 text-slate-100 p-6 shadow-2xl shadow-cyan-950/80">
        <DialogHeader>
          <div className="flex items-center gap-2 mb-1">
            <Compass className="h-5 w-5 text-cyan-400" />
            <DialogTitle className="text-lg font-bold text-slate-100">
              {step === 1 && "Welcome to Aetherion Oracle Arcane"}
              {step === 2 && "Configure Sovereign Persona"}
              {step === 3 && "Sovereignty & Subscription Tiers"}
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs text-muted-foreground">
            {step === 1 && "Autonomous offline intelligence, Bitcoin L1 provenance, and cryptographic verification."}
            {step === 2 && "Personalize your identity and default reasoning model."}
            {step === 3 && "Peer-to-peer access with optional EXCAL/BTC paywall tiers."}
          </DialogDescription>
        </DialogHeader>

        {/* Step 1: Introduction */}
        {step === 1 && (
          <div className="space-y-4 pt-2 text-xs">
            <div className="p-4 rounded-xl bg-cyan-950/20 border border-cyan-800/40 space-y-3">
              <div className="flex items-start gap-3">
                <Brain className="h-5 w-5 text-cyan-400 shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-semibold text-slate-200">Sovereign Offline Intelligence</h4>
                  <p className="text-muted-foreground mt-0.5 leading-relaxed">
                    Runs 100% locally on your machine without cloud telemetry or forced account requirements.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Sparkles className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-semibold text-slate-200">64-Hexagram I Ching & Cinematic Tarot</h4>
                  <p className="text-muted-foreground mt-0.5 leading-relaxed">
                    Cast authentic stochastic readings with immutable SHA-256 proofs and ATART BRC-20 Bitcoin receipts.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <ShieldCheck className="h-5 w-5 text-indigo-400 shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-semibold text-slate-200">Excalibur Chain & Atomic Swaps</h4>
                  <p className="text-muted-foreground mt-0.5 leading-relaxed">
                    Verify Bitcoin P2WSH locks and bridge sovereign liquidity with 0% middleman fees.
                  </p>
                </div>
              </div>
            </div>

            <Button
              onClick={() => setStep(2)}
              className="w-full bg-cyan-600 hover:bg-cyan-500 text-white font-semibold py-2 text-xs flex items-center justify-center gap-1.5"
            >
              Continue Setup <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        )}

        {/* Step 2: Profile & Persona */}
        {step === 2 && (
          <div className="space-y-4 pt-2 text-xs">
            <div>
              <label className="text-[11px] text-muted-foreground font-medium block mb-1.5">
                What should the Oracle call you?
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Sovereign Seeker"
                className="w-full text-xs px-3 py-2 bg-[#0d1424] border border-cyan-900/60 rounded-md text-slate-200 focus:outline-none focus:border-cyan-400"
              />
            </div>

            <div>
              <label className="text-[11px] text-muted-foreground font-medium block mb-1.5">
                Select Default Oracle Model Persona
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPersona("sovereign-r1")}
                  className={`p-3 rounded-lg border text-left transition-all ${
                    persona === "sovereign-r1"
                      ? "border-cyan-400 bg-cyan-950/40 text-cyan-200"
                      : "border-slate-800 bg-[#0d1424] text-slate-400 hover:border-slate-700"
                  }`}
                >
                  <div className="font-bold flex items-center gap-1.5">
                    <Brain className="h-3.5 w-3.5 text-cyan-400" /> Sovereign R1
                  </div>
                  <div className="text-[10px] text-muted-foreground mt-1">
                    Step-by-step thinking traces and deep mathematical proof.
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setPersona("caduceus-oracle")}
                  className={`p-3 rounded-lg border text-left transition-all ${
                    persona === "caduceus-oracle"
                      ? "border-amber-400 bg-amber-950/40 text-amber-200"
                      : "border-slate-800 bg-[#0d1424] text-slate-400 hover:border-slate-700"
                  }`}
                >
                  <div className="font-bold flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 text-amber-400" /> Caduceus Oracle
                  </div>
                  <div className="text-[10px] text-muted-foreground mt-1">
                    64-hexagram I Ching, Tarot, and hermetic synthesis.
                  </div>
                </button>
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <Button
                variant="outline"
                onClick={() => setStep(1)}
                className="flex-1 border-slate-800 text-slate-300 text-xs"
              >
                Back
              </Button>
              <Button
                onClick={() => setStep(3)}
                className="flex-1 bg-cyan-600 hover:bg-cyan-500 text-white font-semibold text-xs flex items-center justify-center gap-1.5"
              >
                Next <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        )}

        {/* Step 3: Tiers & Completion */}
        {step === 3 && (
          <div className="space-y-4 pt-2 text-xs">
            <div className="p-4 rounded-xl bg-[#0d1424] border border-cyan-900/60 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-200">Current Tier: Initiate (Free)</span>
                <span className="text-[10px] bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded-full font-bold">
                  Active
                </span>
              </div>
              <p className="text-muted-foreground text-[11px] leading-relaxed">
                You can start using the offline chat and divination tools immediately for free.
                If you desire unconstrained deep reasoning or autonomous learning, you can upgrade via EXCAL or BTC paywalls anytime.
              </p>
            </div>

            <div className="flex flex-col gap-2 pt-1">
              <Button
                onClick={handleFinish}
                className="w-full bg-cyan-600 hover:bg-cyan-500 text-white font-semibold py-2.5 text-xs shadow-md shadow-cyan-900/40"
              >
                <Check className="h-4 w-4 mr-1.5" /> Enter Sanctuary as Initiate
              </Button>

              {onOpenPaywall && (
                <Button
                  onClick={() => {
                    handleFinish();
                    onOpenPaywall();
                  }}
                  variant="outline"
                  className="w-full border-amber-500/50 text-amber-300 hover:bg-amber-950/30 text-xs py-2"
                >
                  <Zap className="h-3.5 w-3.5 mr-1.5 text-amber-400" /> Explore Adept & Hierophant Tiers
                </Button>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
