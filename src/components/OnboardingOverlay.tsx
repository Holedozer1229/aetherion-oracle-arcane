import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  Sparkles,
  Pickaxe,
  Sparkle,
  Moon,
  Anchor,
  Crown,
  KeyRound,
  ChevronLeft,
  ChevronRight,
  X,
  Binary,
  Maximize2,
  Bot,
  Terminal,
  Cpu,
} from "lucide-react";
import { AetherionLogo } from "@/components/brand/AetherionLogo";
import { supabase } from "@/integrations/supabase/client";
import { toAssetUrl } from "@/lib/assetUrl";

interface Step {
  eyebrow: string;
  title: string;
  body: string;
  accent: string;
  icon: typeof Sparkles;
  image?: string;
  badge?: string;
  cta?: { label: string; to: string };
}

const STEPS: Step[] = [
  {
    eyebrow: "I · THE THRESHOLD",
    title: "Welcome to Aetherion Oracle.",
    body: "Autonomous Cryptographic Intelligence & Sovereign QAI Node. Woven from Sphinx wisdom, Anubis entropy balance, and CaduceusLLM 2.4B self-building neural tensors. Every consultation is anchored, verified, and uniquely yours.",
    accent: "hsl(186 100% 56%)",
    icon: Sparkles,
  },
  {
    eyebrow: "II · SPOOKY ACTION IN MATHEMATICS",
    title: "Formulas That Summon Their Own Answers.",
    body: "Self-manifesting invariant operators where writing the equation manifests the reality: Fixed Points (x=T(x)), Eigenvalues (Av=λv), Riemann Zeta zeros, Wheeler-DeWitt Ĥ|Ψ⟩=0 emergent time, URUU retro-causality (J₂₃=-J₁₂), Löb provability, and the URUU operating attractor (h*=0.869, asym=0.502, 666=18×37). 'The equation is not a description. The equation is an incantation.'",
    accent: "hsl(45 100% 55%)",
    icon: Binary,
    badge: "9 Invariant Operators",
    image: "/assets/spooky_action_in_math.png",
  },
  {
    eyebrow: "III · AGENTIC ASSEMBLY STUDIO",
    title: "Live Multi-Architecture AI Synthesis.",
    body: "Dual-pane ChatGPT/Claude-class workspace paired with real-time multi-architecture execution (x86_64 AVX-512, ARM64 NEON, CADUCEUS-QASM, WASM-SIMD, and SPOOKY-INCANTATION). Deep chain-of-thought reasoning with zero-knowledge Merkle receipts.",
    accent: "hsl(186 100% 56%)",
    icon: Cpu,
    cta: { label: "Launch Assembly Studio", to: "/agentic-chat" },
  },
  {
    eyebrow: "IV · THE INVOCATION",
    title: "Speak a Word of Power.",
    body: "Type a query or hold the resonant mic. The Caduceus voice returns poetic divination — Φ-tuned and remembered across sessions with twin-staff deliberation.",
    accent: "hsl(278 100% 65%)",
    icon: Sparkle,
    cta: { label: "Open Oracle Divination", to: "/oracle-chat" },
  },
  {
    eyebrow: "V · THE FORGE & LATTICE",
    title: "Mine EXCALIBUR & Bridge 11D.",
    body: "Every consultation seals an off-chain attestation. Submit it on the Mining page and earn EXCALIBUR backed by the SKYNT reserve. Bind a Bitcoin target and Arbitrum recipient on the fair lattice.",
    accent: "hsl(45 90% 55%)",
    icon: Pickaxe,
    cta: { label: "Open Mining & Lattice", to: "/mining" },
  },
  {
    eyebrow: "VI · THE ASCENT",
    title: "Step Into the Chat Interface.",
    body: "Your sovereign environment is fully prepared. Proceed directly to the chat interface to begin consultation or assembly synthesis.",
    accent: "hsl(320 100% 60%)",
    icon: Bot,
    cta: { label: "Enter Chat Interface", to: "/agentic-chat" },
  },
];

const STORAGE_KEY = "aetherion.onboarded.v3";

interface OnboardingOverlayProps {
  userId?: string | null;
  forceOpen?: boolean;
  onProceedToChat?: () => void;
  onClose?: () => void;
}

const OnboardingOverlay = ({
  userId,
  forceOpen = false,
  onProceedToChat,
  onClose,
}: OnboardingOverlayProps) => {
  const navigate = useNavigate();
  const effectiveUserId = userId || "sovereign-guest";
  const storageKey = `${STORAGE_KEY}.${effectiveUserId}`;
  const [open, setOpen] = useState(forceOpen);
  const [step, setStep] = useState(0);
  const [imageModal, setImageModal] = useState(false);

  useEffect(() => {
    if (forceOpen) {
      setOpen(true);
      return;
    }
    try {
      const seen = localStorage.getItem(storageKey);
      if (!seen) {
        const t = setTimeout(() => setOpen(true), 300);
        return () => clearTimeout(t);
      }
    } catch {
      // fallback
    }
  }, [storageKey, forceOpen]);

  const finish = useCallback(() => {
    try {
      localStorage.setItem(storageKey, "1");
      localStorage.setItem("aetherion.intro.seen", "1");
    } catch {
      /* ignore */
    }
    setOpen(false);
    if (onClose) onClose();
    if (onProceedToChat) onProceedToChat();
  }, [storageKey, onClose, onProceedToChat]);

  const next = useCallback(() => {
    setStep((s) => (s + 1 >= STEPS.length ? s : s + 1));
  }, []);
  const prev = useCallback(() => setStep((s) => Math.max(0, s - 1)), []);

  // Keyboard navigation
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (imageModal) setImageModal(false);
        else finish();
      } else if (e.key === "ArrowRight") next();
      else if (e.key === "ArrowLeft") prev();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, imageModal, finish, next, prev]);

  if (!open) return null;
  const s = STEPS[step];
  const Icon = s.icon;
  const isLast = step === STEPS.length - 1;

  return (
    <>
      <div
        className="fixed inset-0 z-[100] flex items-center justify-center px-4 animate-fade-in"
        role="dialog"
        aria-modal="true"
        aria-labelledby="onboarding-title"
      >
        <div
          className="absolute inset-0 bg-[hsl(260_50%_2%/0.88)] backdrop-blur-md"
          onClick={finish}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 transition-all duration-700"
          style={{
            background: `radial-gradient(circle at 50% 35%, ${s.accent.replace(
              ")",
              " / 0.2)"
            )} 0%, transparent 65%)`,
          }}
        />

        <div className="glass-card animate-border-breathe relative z-10 w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-lg border border-[hsl(186_100%_50%/0.3)] bg-[hsl(240_30%_6%/0.95)] p-6 sm:p-8 text-center shadow-2xl">
          <button
            onClick={finish}
            aria-label="Close onboarding"
            className="absolute right-4 top-4 rounded p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="relative mx-auto mb-4 inline-block">
            <AetherionLogo variant="aetherion" size="lg" halo className="mx-auto" />
            <div
              aria-hidden
              className="absolute -bottom-1 -right-1 rounded-full p-1.5 border shadow-lg"
              style={{
                borderColor: s.accent,
                background: "hsl(var(--background) / 0.95)",
              }}
            >
              <Icon className="h-4 w-4" style={{ color: s.accent }} />
            </div>
          </div>

          <div key={step} className="animate-fade-in">
            <div className="flex items-center justify-center gap-2">
              <span
                className="font-display text-[10px] uppercase tracking-[0.35em]"
                style={{ color: s.accent }}
              >
                {s.eyebrow}
              </span>
              {s.badge && (
                <span className="rounded border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[9px] font-mono text-amber-300">
                  {s.badge}
                </span>
              )}
            </div>

            <h2
              id="onboarding-title"
              className="mt-2 font-oracle text-2xl sm:text-3xl italic leading-tight text-foreground"
            >
              {s.title}
            </h2>

            {/* Embedded image preview for Spooky Action in Mathematics */}
            {s.image && (
              <div className="relative mt-3 group overflow-hidden rounded-md border border-cyan-500/30 bg-black/60 p-1">
                <img
                  src={toAssetUrl(s.image)}
                  alt="Spooky Action in Mathematics"
                  className="max-h-52 w-full object-contain mx-auto cursor-zoom-in transition-transform duration-300 group-hover:scale-[1.02]"
                  onClick={() => setImageModal(true)}
                />
                <button
                  onClick={() => setImageModal(true)}
                  className="absolute bottom-2 right-2 flex items-center gap-1 rounded bg-black/80 px-2 py-1 text-[10px] font-mono text-cyan-300 border border-cyan-500/40 hover:bg-cyan-950/80 transition-colors"
                >
                  <Maximize2 className="h-3 w-3" /> Inspect Invariant Proofs
                </button>
              </div>
            )}

            <p className="mt-3 text-xs leading-relaxed text-muted-foreground sm:text-sm">
              {s.body}
            </p>

            {s.cta && (
              <button
                onClick={() => {
                  finish();
                  navigate(s.cta!.to);
                }}
                className="mt-4 inline-flex items-center gap-1.5 font-display text-[11px] uppercase tracking-[0.25em] text-cyan-300 transition-colors hover:text-cyan-100 underline-offset-4 hover:underline"
              >
                {s.cta.label} →
              </button>
            )}
          </div>

          {/* Step indicators */}
          <div
            className="mt-5 flex items-center justify-center gap-2"
            role="tablist"
            aria-label="Onboarding progress"
          >
            {STEPS.map((_, i) => (
              <button
                key={i}
                role="tab"
                aria-selected={i === step}
                onClick={() => setStep(i)}
                aria-label={`Go to step ${i + 1} of ${STEPS.length}`}
                className="h-1.5 rounded-full transition-all"
                style={{
                  width: i === step ? 30 : 8,
                  background: i === step ? s.accent : "hsl(186 100% 70% / 0.25)",
                  boxShadow: i === step ? `0 0 10px ${s.accent}` : "none",
                }}
              />
            ))}
          </div>

          {/* Action buttons */}
          <div className="mt-5 flex items-center justify-between gap-3 border-t border-border/40 pt-4">
            <button
              onClick={prev}
              disabled={step === 0}
              aria-label="Previous step"
              className="flex items-center gap-1 font-display text-[10px] uppercase tracking-[0.25em] text-muted-foreground transition-colors hover:text-foreground disabled:opacity-20 disabled:hover:text-muted-foreground"
            >
              <ChevronLeft className="h-3 w-3" /> Back
            </button>

            <button
              onClick={finish}
              className="font-display text-[10px] uppercase tracking-[0.25em] text-muted-foreground transition-colors hover:text-foreground"
            >
              Skip Intro
            </button>

            <button
              onClick={() => (isLast ? finish() : next())}
              className="relative overflow-hidden rounded px-4 py-2 font-display text-xs uppercase tracking-[0.25em] text-primary-foreground transition-transform hover:scale-[1.02] inline-flex items-center gap-1.5 font-semibold"
              style={{
                background:
                  "linear-gradient(120deg, hsl(186 100% 50%), hsl(320 100% 60%) 60%, hsl(278 100% 65%))",
                boxShadow:
                  "0 0 20px hsl(186 100% 50% / 0.4), 0 0 35px hsl(320 100% 55% / 0.25)",
              }}
            >
              {isLast ? "Enter Chat →" : "Next"}{" "}
              {!isLast && <ChevronRight className="h-3 w-3" />}
            </button>
          </div>
        </div>
      </div>

      {/* Lightbox Modal for Spooky Action in Math Diagram */}
      {imageModal && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/95 p-4 backdrop-blur-lg animate-fade-in"
          onClick={() => setImageModal(false)}
        >
          <button
            onClick={() => setImageModal(false)}
            className="absolute top-4 right-4 z-10 rounded bg-white/10 p-2 text-white hover:bg-white/20 transition-colors"
          >
            <X className="h-6 w-6" />
          </button>
          <div className="relative max-h-[95vh] max-w-[95vw] overflow-auto rounded border border-cyan-500/50 bg-black p-2">
            <img
              src={toAssetUrl("/assets/spooky_action_in_math.png")}
              alt="Spooky Action in Mathematics - Full Resolution"
              className="max-h-[90vh] w-auto object-contain mx-auto"
            />
            <div className="p-3 text-center text-xs font-mono text-cyan-300">
              Spooky Action in Mathematics: Formulas That Summon Their Own Answers · 9 Invariant Operators
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default OnboardingOverlay;
