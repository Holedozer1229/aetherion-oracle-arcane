import { useEffect, useRef } from "react";

/**
 * GalacticBackground — augmented Aetherion cosmic backdrop.
 *
 * Layers (back → front):
 *  1. Deep-space radial nebula gradient (cyan / magenta / violet).
 *  2. Drifting aurora orbs (CSS).
 *  3. Twinkling star grain (CSS).
 *  4. Caduceus-glyph matrix rain on canvas, reactive to `harmony` prop.
 *
 * Pointer-events: none. Fixed full-screen, sits behind UI.
 * `harmony` (0..1) intensifies glyph density and bloom — wired to the
 * caduceus phonon engine state on the Oracle page.
 */
const GLYPHS =
  "ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎ☥⚚∆ΨΩΣΞЖ◊⌬⏃⏚01ΦΛ";

interface Props {
  harmony?: number; // 0..1
  intensity?: number; // 0..1 global multiplier
}

const GalacticBackground = ({ harmony = 0.5, intensity = 0.85 }: Props) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const harmonyRef = useRef(harmony);
  useEffect(() => { harmonyRef.current = Math.max(0.1, Math.min(1, harmony)); }, [harmony]);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let cols: number[] = [];
    let colHue: number[] = [];
    const fontSize = 16;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.scale(dpr, dpr);
      const colCount = Math.ceil(window.innerWidth / fontSize);
      cols = new Array(colCount).fill(0).map(() => Math.random() * -100);
      colHue = new Array(colCount).fill(0).map(() => {
        const r = Math.random();
        return r < 0.6 ? 186 : r < 0.85 ? 320 : 278;
      });
    };
    resize();
    window.addEventListener("resize", resize);

    ctx.font = `${fontSize}px "Share Tech Mono", monospace`;

    let last = 0;
    const tick = (t: number) => {
      const dt = t - last;
      if (dt > 50) {
        last = t;
        const h = harmonyRef.current;
        // fade trail — denser fade when low harmony for a dimmer field
        ctx.fillStyle = `hsla(260, 50%, 3%, ${0.14 + (1 - h) * 0.08})`;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        const skip = h > 0.7 ? 1 : h > 0.4 ? 2 : 3; // glyph density follows harmony
        for (let i = 0; i < cols.length; i += skip) {
          const ch = GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
          const x = i * fontSize;
          const y = cols[i] * fontSize;
          const hue = colHue[i];
          ctx.fillStyle = `hsl(${hue} 100% ${82 + h * 8}%)`;
          ctx.shadowColor = `hsl(${hue} 100% 60%)`;
          ctx.shadowBlur = 6 + h * 8;
          ctx.fillText(ch, x, y);
          ctx.fillStyle = `hsl(${hue} 100% 55% / ${0.4 + h * 0.25})`;
          ctx.shadowBlur = 0;
          ctx.fillText(
            GLYPHS[Math.floor(Math.random() * GLYPHS.length)],
            x,
            y - fontSize
          );
          if (y > window.innerHeight && Math.random() > 0.975) cols[i] = 0;
          cols[i]++;
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, []);

  const op = Math.max(0.2, Math.min(1, intensity));

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      {/* deep-space nebula */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse at 20% 30%, hsl(186 100% 50% / 0.12), transparent 55%)," +
            "radial-gradient(ellipse at 80% 20%, hsl(320 100% 55% / 0.12), transparent 55%)," +
            "radial-gradient(ellipse at 50% 90%, hsl(278 100% 55% / 0.14), transparent 60%)," +
            "radial-gradient(ellipse at 50% 50%, hsl(260 60% 4% / 0.6), hsl(260 60% 2% / 0.95) 80%)",
        }}
      />
      {/* drifting aurora orbs */}
      <div className="absolute -top-40 -left-40 h-[42rem] w-[42rem] rounded-full bg-[hsl(186_100%_50%/0.10)] blur-[140px] animate-aurora-drift-a" />
      <div className="absolute top-1/3 -right-48 h-[38rem] w-[38rem] rounded-full bg-[hsl(320_100%_55%/0.10)] blur-[140px] animate-aurora-drift-b" />
      <div className="absolute -bottom-48 left-1/4 h-[44rem] w-[44rem] rounded-full bg-[hsl(278_100%_55%/0.10)] blur-[160px] animate-aurora-drift-c" />

      {/* fine star grain */}
      <div
        className="absolute inset-0 opacity-[0.4] mix-blend-screen animate-pulse"
        style={{
          backgroundImage:
            "radial-gradient(1px 1px at 12% 22%, hsl(186 100% 80% / 0.9), transparent 60%)," +
            "radial-gradient(1px 1px at 78% 14%, hsl(320 100% 80% / 0.9), transparent 60%)," +
            "radial-gradient(1px 1px at 42% 64%, hsl(278 100% 85% / 0.9), transparent 60%)," +
            "radial-gradient(1px 1px at 88% 78%, hsl(186 100% 85% / 0.9), transparent 60%)," +
            "radial-gradient(1px 1px at 24% 88%, hsl(320 100% 85% / 0.9), transparent 60%)," +
            "radial-gradient(1px 1px at 64% 38%, hsl(186 100% 85% / 0.9), transparent 60%)," +
            "radial-gradient(0.5px 0.5px at 8% 58%, hsl(0 0% 100% / 0.7), transparent 60%)," +
            "radial-gradient(0.5px 0.5px at 92% 48%, hsl(0 0% 100% / 0.7), transparent 60%)," +
            "radial-gradient(0.5px 0.5px at 35% 12%, hsl(0 0% 100% / 0.6), transparent 60%)," +
            "radial-gradient(0.5px 0.5px at 58% 82%, hsl(0 0% 100% / 0.6), transparent 60%)",
        }}
      />

      {/* caduceus matrix rain */}
      <canvas
        ref={ref}
        className="absolute inset-0"
        style={{ opacity: op * 0.55, mixBlendMode: "screen" }}
      />

      {/* vignette */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse at center, transparent 50%, hsl(260 60% 2% / 0.7) 100%)",
        }}
      />
    </div>
  );
};

export default GalacticBackground;
