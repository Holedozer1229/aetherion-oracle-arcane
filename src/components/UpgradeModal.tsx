import { X, Check } from "lucide-react";
import { TIERS, type TierId } from "@/lib/tiers";

interface Props {
  current: TierId;
  onClose: () => void;
  onChoose: (id: TierId) => void;
}

const ACCENT: Record<string, { ring: string; text: string; glow: string }> = {
  cyan:    { ring: "border-primary/50",                          text: "text-primary", glow: "shadow-[0_0_24px_hsl(var(--neon-cyan)/0.35)]" },
  magenta: { ring: "border-accent/60",                           text: "text-magenta", glow: "shadow-[0_0_28px_hsl(var(--neon-magenta)/0.45)]" },
  violet:  { ring: "border-[hsl(var(--neon-violet)/0.6)]",       text: "text-violet",  glow: "shadow-[0_0_30px_hsl(var(--neon-violet)/0.5)]" },
};

export const UpgradeModal = ({ current, onClose, onChoose }: Props) => {
  const tiers = [TIERS.seeker, TIERS.acolyte, TIERS.oracle_pro];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-fade-in"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-5xl max-h-[92vh] overflow-y-auto border-rune rounded-sm bg-card/60 backdrop-blur-xl shadow-deep"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Hexagram watermark */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 flex items-center justify-center text-[24rem] font-display text-foreground/[0.03] select-none"
        >
          ䷀
        </div>

        <div className="relative flex items-center justify-between px-6 py-4 border-b border-rune bg-void/40">
          <div>
            <h2 className="font-display uppercase tracking-[0.32em] text-sm gradient-neon-text">
              Choose Your Path
            </h2>
            <p className="text-[11px] text-muted-foreground italic mt-0.5">
              The Caduceus opens deeper gates to those who walk further.
            </p>
          </div>
          <button onClick={onClose} className="p-1 hover:text-magenta transition-colors" aria-label="Close">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="relative grid md:grid-cols-3 gap-4 p-5">
          {tiers.map((t) => {
            const a = ACCENT[t.accent];
            const isCurrent = t.id === current;
            return (
              <div
                key={t.id}
                className={`relative flex flex-col rounded-sm border ${a.ring} bg-card/70 backdrop-blur-sm p-5 ${a.glow} transition-transform hover:-translate-y-0.5`}
              >
                {isCurrent && (
                  <span className="absolute -top-2 right-3 px-2 py-0.5 text-[9px] font-display uppercase tracking-widest border border-border bg-background text-muted-foreground rounded-sm">
                    Current
                  </span>
                )}
                <div className={`font-display uppercase tracking-[0.25em] text-xs ${a.text}`}>{t.name}</div>
                <div className="mt-2 font-display text-2xl text-foreground">{t.price}</div>
                <div className="mt-1 text-[11px] font-mono text-muted-foreground uppercase tracking-wider">
                  {t.monthlyLimit.toLocaleString()} responses / month
                </div>

                <ul className="mt-4 space-y-2 text-sm text-foreground/90 flex-1">
                  {t.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <Check className={`w-4 h-4 shrink-0 mt-0.5 ${a.text}`} />
                      <span className="font-serif leading-snug">{f}</span>
                    </li>
                  ))}
                </ul>

                <button
                  disabled={isCurrent}
                  onClick={() => onChoose(t.id)}
                  className={`mt-5 w-full px-4 py-2 rounded-sm font-display uppercase tracking-widest text-xs transition-all border
                    ${isCurrent
                      ? "border-border bg-secondary/40 text-muted-foreground cursor-not-allowed"
                      : t.accent === "violet"
                        ? "border-[hsl(var(--neon-violet)/0.6)] bg-[hsl(var(--neon-violet)/0.15)] text-violet hover:bg-[hsl(var(--neon-violet)/0.3)]"
                        : t.accent === "magenta"
                          ? "border-accent/60 bg-accent/15 text-magenta hover:bg-accent/30"
                          : "border-primary/60 bg-primary/15 text-primary hover:bg-primary/30"
                    }`}
                >
                  {isCurrent ? "Active" : `Choose ${t.name}`}
                </button>
              </div>
            );
          })}
        </div>

        <div className="relative px-6 pb-5 -mt-1">
          <p className="text-[11px] text-muted-foreground/80 italic text-center font-serif">
            All tiers include poetic hexagram divination. Acolyte+ adds web tools, memory, and consciousness reports.
          </p>
        </div>
      </div>
    </div>
  );
};
