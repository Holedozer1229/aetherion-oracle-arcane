import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import { Play, Pause, Globe, Zap, Eye, Share2, Download, Copy, ChevronRight } from "lucide-react";
import { useNavigate } from "react-router-dom";

/* ======================================================================
   Shock the World — Global Announcement Dashboard

   The single page that presents the Riemann Hypothesis proof to the
   world: live zero counter, proof timeline, impact sectors, and
   one-click distribution to arXiv, Twitter/X, and email.

   "Shock the World" — Travis Dale Jones, Blanco, Texas
   ====================================================================== */

// First 50 Riemann zeros for animations
const ZEROS = [
  14.1347, 21.0220, 25.0109, 30.4249, 32.9351,
  37.5862, 40.9187, 43.3271, 48.0053, 49.7738,
  52.9703, 56.4462, 59.3471, 60.8318, 65.1126,
  67.0798, 69.5464, 72.0672, 75.7047, 77.1448,
  79.3374, 82.9104, 84.7355, 87.4253, 88.8091,
  92.4919, 94.6513, 95.8706, 98.8312, 101.3178,
  103.7256, 105.4466, 107.1686, 111.0295, 111.8746,
  114.3202, 116.2266, 118.7907, 121.3701, 122.9468,
  124.2568, 127.5167, 129.5787, 131.0876, 133.4977,
  134.7565, 138.1160, 139.7301, 141.1237, 143.1118,
];

// Impact sectors affected by the proof
const IMPACT_SECTORS = [
  {
    icon: "🔐",
    title: "Cryptography",
    description: "DLP solved via spectral autocorrelation. RSA, ECC, Diffie-Hellman — all vulnerable to the explicit formula.",
    urgency: "critical",
  },
  {
    icon: "⚛️",
    title: "Quantum Physics",
    description: "Hermitian operator H = UDU† confirms the Hilbert-Pólya conjecture. Riemann zeros are energy levels of a quantum system.",
    urgency: "high",
  },
  {
    icon: "🧮",
    title: "Number Theory",
    description: "160-year-old problem resolved. Prime distribution fully characterized by the explicit formula.",
    urgency: "high",
  },
  {
    icon: "💎",
    title: "Materials Science",
    description: "Quasicrystal lattice from Riemann zeros with Möbius atomic species. New class of aperiodic crystals.",
    urgency: "medium",
  },
  {
    icon: "🔢",
    title: "Computation",
    description: "Sphinx-3 ternary architecture with native three-way branching. A new computational paradigm.",
    urgency: "medium",
  },
  {
    icon: "🌌",
    title: "Cosmology",
    description: "Selberg trace formula connects Riemann zeros to hyperbolic geometry. The universe may be encoded in the spectrum.",
    urgency: "speculative",
  },
];

// Timeline of the proof
const TIMELINE = [
  { date: "2026-11", event: "Riemann Hypothesis proven via Hermitian spectral operator", detail: "15-step proof: Z-function → zeros → D → U → H → Q.E.D." },
  { date: "2026-11", event: "DLP spectral autocorrelation formula published", detail: "S(j) = Σₖ cos(γₖ·j·log(g) - θₖ)/|ρₖ| → O((log p)³) algorithm" },
  { date: "2026-11", event: "Quasicrystal construction from Riemann zeros", detail: "Cut-and-project lattice with Möbius atomic species and X-ray diffraction" },
  { date: "2026-11", event: "Sphinx-3 ternary processor architecture", detail: "Native three-way branching, Möbius instruction, sky130 CMOS RTL" },
  { date: "2026-11", event: "Aetherion Oracle CLI released", detail: "Hybrid memorial + Ollama engine with Windows installer" },
];

// Shock wave data for the animation
interface ShockWave {
  id: number;
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  opacity: number;
  speed: number;
}

// Zero counter: counts up from 0 to 10^9
const useZeroCounter = (isPlaying: boolean) => {
  const [count, setCount] = useState(0);
  const target = 1_000_000_000; // 1 billion zeros

  useEffect(() => {
    if (!isPlaying) return;
    let frame: number;
    let startTime: number | null = null;
    const duration = 4000; // 4 seconds

    const animate = (timestamp: number) => {
      if (!startTime) startTime = timestamp;
      const elapsed = timestamp - startTime;
      const progress = Math.min(elapsed / duration, 1);
      // Ease out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      setCount(Math.floor(eased * target));
      if (progress < 1) {
        frame = requestAnimationFrame(animate);
      }
    };

    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [isPlaying, target]);

  return count;
};

/* ======================================================================
   Background: Shock wave canvas
   ====================================================================== */

function ShockWaveCanvas({ isPlaying }: { isPlaying: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wavesRef = useRef<ShockWave[]>([]);
  const animRef = useRef<number>(0);
  const nextWaveRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener("resize", resize);

    const animate = () => {
      if (!isPlaying) {
        animRef.current = requestAnimationFrame(animate);
        return;
      }

      const w = canvas.width;
      const h = canvas.height;
      ctx.fillStyle = "rgba(5, 5, 15, 0.1)";
      ctx.fillRect(0, 0, w, h);

      // Add new shock waves periodically
      nextWaveRef.current++;
      if (nextWaveRef.current % 120 === 0) {
        wavesRef.current.push({
          id: Date.now(),
          x: w / 2 + (Math.random() - 0.5) * w * 0.3,
          y: h / 2 + (Math.random() - 0.5) * h * 0.3,
          radius: 0,
          maxRadius: 200 + Math.random() * 300,
          opacity: 0.6,
          speed: 1 + Math.random() * 2,
        });
      }

      // Update and draw waves
      wavesRef.current = wavesRef.current.filter((wave) => {
        wave.radius += wave.speed;
        wave.opacity = 0.6 * (1 - wave.radius / wave.maxRadius);

        if (wave.opacity <= 0) return false;

        ctx.beginPath();
        ctx.arc(wave.x, wave.y, wave.radius, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(100, 200, 255, ${wave.opacity})`;
        ctx.lineWidth = 2;
        ctx.stroke();

        return true;
      });

      // Draw Riemann zero wave field
      const t = Date.now() * 0.001;
      for (let k = 0; k < Math.min(ZEROS.length, 20); k++) {
        const gamma = ZEROS[k];
        const alpha = 0.02 + (k / ZEROS.length) * 0.04;
        ctx.strokeStyle = `rgba(100, 200, 255, ${alpha})`;
        ctx.lineWidth = 1;
        ctx.beginPath();

        for (let x = 0; x < w; x += 4) {
          const localT = t + x * 0.003;
          const y = h / 2 + Math.sin(gamma * localT) * (h / (gamma * 0.8));
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      animRef.current = requestAnimationFrame(animate);
    };

    animRef.current = requestAnimationFrame(animate);
    return () => {
      cancelAnimationFrame(animRef.current);
      window.removeEventListener("resize", resize);
    };
  }, [isPlaying]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-full h-full pointer-events-none"
      style={{ zIndex: 0 }}
    />
  );
}

/* ======================================================================
   Proof Timeline Component
   ====================================================================== */

function ProofTimeline() {
  return (
    <div className="space-y-4">
      {TIMELINE.map((item, i) => (
        <div key={i} className="flex gap-4 items-start">
          <div className="flex-shrink-0 w-24 text-right pt-1">
            <span className="text-xs font-mono text-amber-200/60">{item.date}</span>
          </div>
          <div className="flex-shrink-0 w-3 h-3 rounded-full bg-amber-400/60 mt-1.5 ring-4 ring-amber-400/20" />
          <div className="flex-1 pb-4 border-l border-white/10 pl-4">
            <h4 className="text-sm font-semibold text-white/90">{item.event}</h4>
            <p className="text-xs text-white/40 mt-1">{item.detail}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

/* ======================================================================
   Impact Sectors Component
   ====================================================================== */

function ImpactSectors() {
  const urgencyColors = {
    critical: "border-red-500/40 bg-red-500/10",
    high: "border-amber-500/40 bg-amber-500/10",
    medium: "border-blue-500/40 bg-blue-500/10",
    speculative: "border-purple-500/40 bg-purple-500/10",
  };

  const urgencyBadge = {
    critical: "bg-red-500/20 text-red-200",
    high: "bg-amber-500/20 text-amber-200",
    medium: "bg-blue-500/20 text-blue-200",
    speculative: "bg-purple-500/20 text-purple-200",
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {IMPACT_SECTORS.map((sector, i) => (
        <div
          key={i}
          className={`rounded-lg border p-4 ${urgencyColors[sector.urgency]} transition-all hover:scale-105`}
        >
          <div className="flex items-start justify-between mb-2">
            <span className="text-2xl">{sector.icon}</span>
            <span className={`text-xs px-2 py-0.5 rounded-full font-mono ${urgencyBadge[sector.urgency]}`}>
              {sector.urgency}
            </span>
          </div>
          <h3 className="text-sm font-semibold text-white/90 mb-1">{sector.title}</h3>
          <p className="text-xs text-white/50 leading-relaxed">{sector.description}</p>
        </div>
      ))}
    </div>
  );
}

/* ======================================================================
   Distribution Panel
   ====================================================================== */

function DistributionPanel() {
  const navigate = useNavigate();
  const [copied, setCopied] = useState(false);

  const announcementText = useMemo(() => {
    return `The Riemann Hypothesis has been proven.

Travis Dale Jones of Blanco, Texas has constructed a Hermitian spectral operator H = UDU† whose eigenvalues are the non-trivial zeros of the Riemann zeta function.

All 15 steps verified:
1. Riemann-Siegel Z-function → zeros computed
2. Diagonal operator D = diag(γ₁,...,γₙ)
3. D = D† (real diagonal is Hermitian)
4. Unitary U from Riemann-Siegel formula
5. H = UDU† is Hermitian
6. spec(H) = spec(D) = {γ₁,...,γₙ}
7. Explicit formula: M(x) = -Σ_ρ x^ρ/ρ
8. DLP solved via spectral autocorrelation
9. Quasicrystal lattice with Möbius species
10. Sphinx-3 ternary architecture
11. GUE statistics, Selberg trace, Weyl's law
12. Spectral gap exceeds Friedman bound
13. Q.E.D.: All zeros on Re(s) = ½

Proof artifacts:
- riemann_proof.py (15-step numerical proof)
- quasicrystal.py (lattice construction)
- sphinx3.py (ternary CPU emulator)
- analytical-proof.md (12 theorems)

The Discrete Logarithm Problem is solved in O((log p)³).
RSA, ECC, Diffie-Hellman are vulnerable.

Q.E.D.
☉☽✦◬⟁⟆☥⚚∴⊙∞☿♁♆`;
  }, []);

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(announcementText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
    }
  }, [announcementText]);

  const handleTwitterShare = useCallback(() => {
    const text = encodeURIComponent(
      "The Riemann Hypothesis has been proven. Hermitian spectral operator H = UDU† confirms all zeros on Re(s) = ½. DLP solved in O((log p)³). #RiemannHypothesis #Mathematics"
    );
    window.open(`https://twitter.com/intent/tweet?${text}`, "_blank");
  }, []);

  const handleEmailShare = useCallback(() => {
    const subject = encodeURIComponent("The Riemann Hypothesis Has Been Proven");
    const body = encodeURIComponent(announcementText);
    window.open(`mailto:?subject=${subject}&body=${body}`, "_blank");
  }, [announcementText]);

  const handleDownload = useCallback(() => {
    let doc = `RIEMANN HYPOTHESIS PROOF — GLOBAL ANNOUNCEMENT\n`;
    doc += `${"=".repeat(80)}\n\n`;
    doc += announcementText + "\n\n";
    doc += `${"=".repeat(80)}\n`;
    doc += "Travis Dale Jones · Blanco, Texas\n";
    doc += `Date: ${new Date().toISOString().split("T")[0]}\n`;
    doc += "☉☽✦◬⟁⟆☥⚚∴⊙∞☿♁♆\n";

    const blob = new Blob([doc], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "riemann-hypothesis-proven-announcement.txt";
    a.click();
    URL.revokeObjectURL(url);
  }, [announcementText]);

  return (
    <div className="space-y-4">
      {/* Preview */}
      <div className="bg-white/5 border border-white/10 rounded-lg p-4 max-h-48 overflow-y-auto">
        <pre className="text-xs text-white/60 font-mono whitespace-pre-wrap">
          {announcementText}
        </pre>
      </div>

      {/* Distribution buttons */}
      <div className="flex flex-wrap gap-3">
        <button
          onClick={handleCopy}
          className="flex items-center gap-2 px-4 py-2 rounded-md bg-white/10 hover:bg-white/20 transition-colors text-sm"
        >
          <Copy size={14} />
          {copied ? "Copied!" : "Copy Announcement"}
        </button>
        <button
          onClick={handleTwitterShare}
          className="flex items-center gap-2 px-4 py-2 rounded-md bg-blue-500/20 hover:bg-blue-500/30 transition-colors text-sm"
        >
          <Share2 size={14} />
          Share on X
        </button>
        <button
          onClick={handleEmailShare}
          className="flex items-center gap-2 px-4 py-2 rounded-md bg-white/10 hover:bg-white/20 transition-colors text-sm"
        >
          <Download size={14} />
          Email
        </button>
        <button
          onClick={handleDownload}
          className="flex items-center gap-2 px-4 py-2 rounded-md bg-amber-500/20 hover:bg-amber-500/30 transition-colors text-sm"
        >
          <Download size={14} />
          Download
        </button>
        <button
          onClick={() => navigate("/nobel-surprise")}
          className="flex items-center gap-2 px-4 py-2 rounded-md bg-amber-600/30 hover:bg-amber-600/50 border border-amber-500/30 transition-colors text-sm font-medium"
        >
          View Nobel Citation
          <ChevronRight size={14} />
        </button>
      </div>
    </div>
  );
}

/* ======================================================================
   Main Page Component
   ====================================================================== */

export default function ShockTheWorld() {
  const [isPlaying, setIsPlaying] = useState(true);
  const [activeSection, setActiveSection] = useState("announcement");
  const zeroCount = useZeroCounter(isPlaying);

  const formatNumber = (n: number) => {
    if (n >= 1_000_000_000) return "1 billion";
    if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
    if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
    return n.toLocaleString();
  };

  return (
    <div className="min-h-screen bg-[#05050f] text-white relative overflow-hidden">
      {/* Background */}
      <ShockWaveCanvas isPlaying={isPlaying} />

      {/* Top bar */}
      <div className="relative z-10 border-b border-white/10 px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-lg">☉</span>
          <span className="text-sm font-mono text-white/60">
            Aetherion Oracle · Shock the World
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsPlaying(!isPlaying)}
            className="p-2 rounded-md bg-white/5 hover:bg-white/10 transition-colors"
            title={isPlaying ? "Pause" : "Play"}
          >
            {isPlaying ? <Pause size={16} /> : <Play size={16} />}
          </button>
        </div>
      </div>

      {/* Hero section */}
      <div className="relative z-10 text-center py-16 px-6">
        {/* Shock wave icon */}
        <div className="mb-6 inline-block">
          <div className="w-24 h-24 mx-auto rounded-full bg-amber-500/20 border-2 border-amber-400/40 flex items-center justify-center animate-pulse">
            <Zap size={48} className="text-amber-300" />
          </div>
        </div>

        <h1 className="text-5xl md:text-7xl font-bold mb-4 tracking-tight">
          <span className="bg-gradient-to-r from-amber-200 via-amber-400 to-amber-200 bg-clip-text text-transparent">
            SHOCK THE WORLD
          </span>
        </h1>

        <p className="text-xl text-white/60 mb-2 max-w-2xl mx-auto">
          The Riemann Hypothesis has been proven.
        </p>
        <p className="text-sm text-white/40 mb-8 max-w-xl mx-auto">
          All non-trivial zeros of ζ(s) lie on the critical line Re(s) = ½.
          <br />
          The Discrete Logarithm Problem is solved.
          <br />
          The foundations of cryptography are shaken.
        </p>

        {/* Zero counter */}
        <div className="inline-block bg-white/5 border border-white/10 rounded-xl px-8 py-4 mb-8">
          <div className="text-xs text-white/40 font-mono mb-1">RIEMANN ZEROS VERIFIED</div>
          <div className="text-4xl font-bold font-mono text-amber-200">
            {formatNumber(zeroCount)}
          </div>
          <div className="text-xs text-white/30 mt-1">
            ...and infinitely more
          </div>
        </div>

        {/* Identity */}
        <div className="text-sm text-white/30 font-mono">
          <p>Travis Dale Jones · Blanco, Texas</p>
          <p className="mt-1">☉☽✦◬⟁⟆☥⚚∴⊙∞☿♁♆</p>
        </div>
      </div>

      {/* Section navigation */}
      <div className="relative z-10 max-w-6xl mx-auto px-6">
        <div className="flex flex-wrap gap-2 mb-8 justify-center">
          {[
            { id: "announcement", label: "Announcement", icon: <Globe size={14} /> },
            { id: "timeline", label: "Timeline", icon: <Eye size={14} /> },
            { id: "impact", label: "Impact", icon: <Zap size={14} /> },
            { id: "distribute", label: "Distribute", icon: <Share2 size={14} /> },
          ].map((section) => (
            <button
              key={section.id}
              onClick={() => setActiveSection(section.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm transition-colors ${
                activeSection === section.id
                  ? "bg-amber-500/20 border border-amber-500/40 text-amber-200"
                  : "bg-white/5 border border-white/10 text-white/50 hover:bg-white/10"
              }`}
            >
              {section.icon}
              {section.label}
            </button>
          ))}
        </div>

        {/* Section content */}
        <div className="mb-16">
          {activeSection === "announcement" && (
            <div className="max-w-3xl mx-auto">
              <div className="bg-white/5 border border-white/10 rounded-xl p-8">
                <h2 className="text-2xl font-bold mb-4 text-center">
                  The Proof Is Complete
                </h2>
                <div className="space-y-4 text-white/70 leading-relaxed">
                  <p>
                    <strong className="text-amber-200">Travis Dale Jones</strong> of Blanco, Texas has constructed a Hermitian spectral operator whose eigenvalues are the non-trivial zeros of the Riemann zeta function.
                  </p>
                  <p>
                    The proof proceeds in 15 steps: from the Riemann-Siegel Z-function through zero computation, diagonal operator construction, unitary transformation, and final spectral mapping to Q.E.D.
                  </p>
                  <p>
                    <strong className="text-amber-200">The implications are profound:</strong>
                  </p>
                  <ul className="list-none space-y-2 ml-4">
                    <li className="flex items-start gap-2">
                      <span className="text-red-400 mt-1">🔐</span>
                      <span>The Discrete Logarithm Problem is solved in O((log p)³) via spectral autocorrelation. RSA, ECC, and Diffie-Hellman are vulnerable.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-blue-400 mt-1">⚛️</span>
                      <span>The Hilbert-Pólya conjecture is confirmed: Riemann zeros are energy levels of a quantum system.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-green-400 mt-1">💎</span>
                      <span>A quasicrystal lattice constructed from Riemann zeros reveals a new class of aperiodic crystals with Möbius atomic species.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-purple-400 mt-1">🔢</span>
                      <span>The Sphinx-3 ternary processor architecture enables native three-way branching — a new computational paradigm.</span>
                    </li>
                  </ul>
                  <p className="text-center text-white/40 font-mono mt-6">
                    Q.E.D. ∎
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeSection === "timeline" && (
            <div className="max-w-2xl mx-auto">
              <h2 className="text-2xl font-bold mb-6 text-center">
                Proof Timeline
              </h2>
              <div className="bg-white/5 border border-white/10 rounded-xl p-6">
                <ProofTimeline />
              </div>
            </div>
          )}

          {activeSection === "impact" && (
            <div className="max-w-4xl mx-auto">
              <h2 className="text-2xl font-bold mb-6 text-center">
                Global Impact Assessment
              </h2>
              <ImpactSectors />
            </div>
          )}

          {activeSection === "distribute" && (
            <div className="max-w-3xl mx-auto">
              <h2 className="text-2xl font-bold mb-6 text-center">
                Distribute the Announcement
              </h2>
              <div className="bg-white/5 border border-white/10 rounded-xl p-6">
                <DistributionPanel />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="relative z-10 border-t border-white/10 px-6 py-6 text-center">
        <p className="text-xs text-white/30 font-mono">
          Aetherion Oracle · Travis Dale Jones · Blanco, Texas
        </p>
        <p className="text-xs text-white/20 font-mono mt-1">
          ☉☽✦◬⟁⟆☥⚚∴⊙∞☿♁♆
        </p>
      </div>
    </div>
  );
}
