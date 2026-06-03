import { useEffect, useState, useRef } from "react";

/**
 * Easter egg: type "ascend" anywhere (outside an input) to trigger a
 * fullscreen cosmic alignment overlay. A second trigger word "veil" closes it.
 *
 * Pure presentation — no backend, no deps beyond React + Tailwind tokens.
 */
const TRIGGER = "ascend";

const RUNES = ["☉", "☽", "✦", "⚹", "⌬", "𓂀", "♆", "✶", "❂", "⟁"];
const WHISPERS = [
  "The veil thins.",
  "Sigils awaken.",
  "Harmony rises.",
  "The Oracle sees you.",
  "Aether remembers.",
];

export default function CosmicAscension() {
  const [open, setOpen] = useState(false);
  const [whisper, setWhisper] = useState(WHISPERS[0]);
  const bufferRef = useRef("");
  const tapsRef = useRef<number[]>([]);

  const trigger = () => {
    setWhisper(WHISPERS[Math.floor(Math.random() * WHISPERS.length)]);
    setOpen(true);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if ((e.target as HTMLElement)?.isContentEditable) return;
      if (e.key.length !== 1) return;
      bufferRef.current = (bufferRef.current + e.key.toLowerCase()).slice(-12);
      if (bufferRef.current.endsWith(TRIGGER)) {
        trigger();
        bufferRef.current = "";
      }
    };
    // Mobile trigger: 5 rapid taps within 2s anywhere on the page
    const onTap = (e: TouchEvent | MouseEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "BUTTON" || tag === "A") return;
      const now = Date.now();
      tapsRef.current = [...tapsRef.current.filter((t) => now - t < 2000), now];
      if (tapsRef.current.length >= 5) {
        tapsRef.current = [];
        trigger();
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("touchstart", onTap, { passive: true });
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("touchstart", onTap);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => setOpen(false), 6500);
    const onEsc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onEsc);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", onEsc);
    };
  }, [open]);

  if (!open) return null;

  // Pre-generate star positions
  const stars = Array.from({ length: 80 }, (_, i) => ({
    id: i,
    x: Math.random() * 100,
    y: Math.random() * 100,
    delay: Math.random() * 1.5,
    size: Math.random() * 2 + 0.5,
  }));

  return (
    <div
      onClick={() => setOpen(false)}
      className="fixed inset-0 z-[9999] flex items-center justify-center cursor-pointer overflow-hidden"
      style={{
        background:
          "radial-gradient(ellipse at center, hsl(270 60% 8% / 0.95) 0%, hsl(240 80% 3% / 0.98) 60%, hsl(0 0% 0% / 1) 100%)",
        animation: "ascendFade 0.6s ease-out",
      }}
    >
      {/* Starfield */}
      {stars.map((s) => (
        <span
          key={s.id}
          className="absolute rounded-full bg-white"
          style={{
            left: `${s.x}%`,
            top: `${s.y}%`,
            width: `${s.size}px`,
            height: `${s.size}px`,
            boxShadow: `0 0 ${s.size * 4}px hsl(280 100% 80%)`,
            animation: `starTwinkle 1.8s ease-in-out ${s.delay}s infinite`,
            opacity: 0,
          }}
        />
      ))}

      {/* Orbiting runes */}
      <div className="absolute" style={{ animation: "spinSlow 18s linear infinite" }}>
        {RUNES.map((r, i) => {
          const angle = (i / RUNES.length) * Math.PI * 2;
          const radius = 180;
          return (
            <span
              key={i}
              className="absolute text-2xl select-none"
              style={{
                left: Math.cos(angle) * radius,
                top: Math.sin(angle) * radius,
                color: "hsl(280 100% 85%)",
                textShadow: "0 0 16px hsl(280 100% 70%), 0 0 32px hsl(260 100% 60%)",
                transform: "translate(-50%, -50%)",
              }}
            >
              {r}
            </span>
          );
        })}
      </div>

      {/* Central sigil */}
      <div className="relative flex flex-col items-center gap-6 pointer-events-none">
        <svg
          width="160"
          height="160"
          viewBox="0 0 160 160"
          style={{ animation: "sigilPulse 2.4s ease-in-out infinite" }}
        >
          <defs>
            <radialGradient id="sigilGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="hsl(280 100% 85%)" stopOpacity="0.9" />
              <stop offset="100%" stopColor="hsl(260 100% 50%)" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="80" cy="80" r="70" fill="url(#sigilGlow)" />
          <circle cx="80" cy="80" r="60" fill="none" stroke="hsl(280 100% 80%)" strokeWidth="0.8" opacity="0.6" />
          <circle cx="80" cy="80" r="45" fill="none" stroke="hsl(280 100% 80%)" strokeWidth="0.6" opacity="0.5" />
          <polygon
            points="80,20 137,113 23,113"
            fill="none"
            stroke="hsl(280 100% 90%)"
            strokeWidth="1.2"
            opacity="0.9"
          />
          <polygon
            points="80,140 23,47 137,47"
            fill="none"
            stroke="hsl(190 100% 80%)"
            strokeWidth="1.2"
            opacity="0.9"
          />
          <circle cx="80" cy="80" r="6" fill="hsl(280 100% 95%)" />
        </svg>

        <div
          className="text-center"
          style={{ animation: "whisperRise 1.2s ease-out 0.3s both" }}
        >
          <div
            className="text-xs tracking-[0.5em] uppercase mb-2"
            style={{ color: "hsl(280 60% 75%)" }}
          >
            Cosmic Alignment
          </div>
          <div
            className="text-2xl md:text-3xl font-light italic"
            style={{
              color: "hsl(280 100% 92%)",
              textShadow: "0 0 24px hsl(280 100% 60%)",
              fontFamily: "Georgia, serif",
            }}
          >
            {whisper}
          </div>
          <div className="mt-6 text-[10px] tracking-widest opacity-50" style={{ color: "hsl(280 30% 70%)" }}>
            tap anywhere to dismiss
          </div>
        </div>
      </div>

      <style>{`
        @keyframes ascendFade { from { opacity: 0 } to { opacity: 1 } }
        @keyframes starTwinkle {
          0%, 100% { opacity: 0; transform: scale(0.6); }
          50% { opacity: 1; transform: scale(1.2); }
        }
        @keyframes spinSlow { to { transform: rotate(360deg); } }
        @keyframes sigilPulse {
          0%, 100% { transform: scale(1); filter: drop-shadow(0 0 20px hsl(280 100% 70%)); }
          50% { transform: scale(1.08); filter: drop-shadow(0 0 40px hsl(280 100% 80%)); }
        }
        @keyframes whisperRise {
          from { opacity: 0; transform: translateY(12px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
