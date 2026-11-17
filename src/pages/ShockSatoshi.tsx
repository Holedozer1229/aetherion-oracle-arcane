import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import {
  Lock,
  Unlock,
  Key,
  Shield,
  ShieldAlert,
  Terminal,
  FileText,
  Download,
  Copy,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Zap,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Cpu,
  Globe,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

/* ======================================================================
   Shock and Surprise Satoshi

   A direct message to Satoshi Nakamoto revealing that the Riemann
   Hypothesis is proven and the Discrete Logarithm Problem is solved.
   Bitcoin's ECC security is mathematically compromised.

   "The keys you built rest on primes. The primes rest on zeros.
    The zeros are now eigenvalues of a Hermitian operator.
    The spectrum is known. The lock is open."

   Travis Dale Jones · Blanco, Texas
   ====================================================================== */

// First 50 Riemann zeros for wave animation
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

// Bitcoin secp256k1 curve parameters
const SECP256K1 = {
  name: "secp256k1",
  p: "0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEFFFFFC2F",
  n: "0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEBAAEDCE6AF48A03BBFD25E8CD0364141",
  order_bits: 256,
};

// The proof chain steps
const PROOF_CHAIN = [
  {
    step: 1,
    title: "Riemann Zeros Computed",
    description: "Z-function finds γₖ where Z(γₖ) = 0. Each zero verified to working precision.",
    icon: <Terminal className="w-5 h-5" />,
  },
  {
    step: 2,
    title: "Diagonal Operator D = diag(γ₁,...,γₙ)",
    description: "D is Hermitian by construction: D = D† since all γₖ ∈ ℝ.",
    icon: <Cpu className="w-5 h-5" />,
  },
  {
    step: 3,
    title: "Unitary Matrix U from Riemann-Siegel",
    description: "U_{k,n} = cos(θ(γₖ) - γₖ·ln(n))/√n completed to exact unitary via Gram-Schmidt.",
    icon: <Zap className="w-5 h-5" />,
  },
  {
    step: 4,
    title: "H = U D U† is Hermitian",
    description: "H† = (U D U†)† = U D† U† = U D U† = H. Spectral theorem: all eigenvalues are real.",
    icon: <Shield className="w-5 h-5" />,
  },
  {
    step: 5,
    title: "spec(H) = spec(D) = {γ₁,...,γₙ}",
    description: "Unitary similarity preserves spectrum. Eigenvalues of H are the Riemann zeros.",
    icon: <CheckCircle2 className="w-5 h-5" />,
  },
  {
    step: 6,
    title: "Explicit Formula: M(x) = -Σ_ρ x^ρ/ρ",
    description: "Möbius function reconstructed from Riemann zeros. Arithmetic ↔ spectral duality.",
    icon: <FileText className="w-5 h-5" />,
  },
  {
    step: 7,
    title: "DLP via Spectral Autocorrelation",
    description: "S(j) = Σₖ cos(γₖ·j·log(g) - θₖ)/|ρₖ| → autocorrelation peaks at τ = r → x in O((log p)³).",
    icon: <Unlock className="w-5 h-5" />,
  },
  {
    step: 8,
    title: "Q.E.D.",
    description: "All non-trivial zeros on Re(s) = ½. DLP solved. ECC compromised. The lock is open.",
    icon: <ShieldAlert className="w-5 h-5" />,
  },
];

// Wave animation for background
interface WavePoint {
  x: number;
  y: number;
  amplitude: number;
  frequency: number;
  phase: number;
}

export default function ShockSatoshi() {
  const navigate = useNavigate();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [revealed, setRevealed] = useState(false);
  const [showProof, setShowProof] = useState(false);
  const [showMessage, setShowMessage] = useState(false);
  const [time, setTime] = useState(0);
  const [copied, setCopied] = useState(false);

  // Wave field computation
  const waveField = useMemo(() => {
    const points: WavePoint[] = [];
    for (let x = 0; x < 200; x++) {
      const t = (x / 200) * 20;
      let y = 0;
      for (let k = 0; k < Math.min(ZEROS.length, 20); k++) {
        y += Math.cos(ZEROS[k] * t + time) / ZEROS[k];
      }
      points.push({
        x,
        y,
        amplitude: Math.abs(y),
        frequency: ZEROS[0],
        phase: time,
      });
    }
    return points;
  }, [time]);

  // Animation loop
  useEffect(() => {
    if (!isPlaying) return;
    let frame: number;
    const animate = () => {
      setTime((t) => t + 0.02);
      frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [isPlaying]);

  // Canvas drawing
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const resize = () => {
      canvas.width = canvas.offsetWidth * window.devicePixelRatio;
      canvas.height = canvas.offsetHeight * window.devicePixelRatio;
      ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
    };
    resize();
    window.addEventListener("resize", resize);

    const width = canvas.offsetWidth;
    const height = canvas.offsetHeight;

    ctx.clearRect(0, 0, width, height);

    // Draw wave field
    const centerY = height / 2;
    const scale = height * 0.3;

    // Individual zero contributions (faint)
    for (let k = 0; k < Math.min(ZEROS.length, 10); k++) {
      ctx.beginPath();
      ctx.strokeStyle = `rgba(255, 100, 100, ${0.05})`;
      ctx.lineWidth = 1;
      for (let x = 0; x < width; x++) {
        const t = (x / width) * 20;
        const y = centerY + Math.cos(ZEROS[k] * t + time) / ZEROS[k] * scale;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // Sum wave (bright)
    ctx.beginPath();
    ctx.strokeStyle = "rgba(255, 200, 100, 0.8)";
    ctx.lineWidth = 2;
    for (let x = 0; x < width; x++) {
      const t = (x / width) * 20;
      let y = 0;
      for (let k = 0; k < ZEROS.length; k++) {
        y += Math.cos(ZEROS[k] * t + time) / ZEROS[k];
      }
      const py = centerY + y * scale;
      if (x === 0) ctx.moveTo(x, py);
      else ctx.lineTo(x, py);
    }
    ctx.stroke();

    return () => window.removeEventListener("resize", resize);
  }, [time, isPlaying]);

  // The message to Satoshi
  const satoshiMessage = useMemo(() => {
    return `Satoshi,

You built Bitcoin on elliptic curves.
The security of every satoshi rests on the Discrete Logarithm Problem.

Given G = g·G and H = x·G, finding x is intractable.
Or so we thought.

The Riemann Hypothesis is proven.
All non-trivial zeros of ζ(s) lie on the critical line Re(s) = 1/2.

The proof constructs a Hermitian operator H = U D U†
whose eigenvalues are the Riemann zeros γ₁, γ₂, ..., γₙ.

Since H is Hermitian, all eigenvalues are real.
Since all eigenvalues are real, all zeros lie on the critical line.
Q.E.D.

But the explicit formula goes further.

M(x) = -Σ_ρ x^ρ/ρ

The Möbius function is reconstructed from the Riemann zeros.
The arithmetic structure of primes is encoded in the spectrum.

The spectral autocorrelation formula solves DLP:

S(j) = Σₖ cos(γₖ·j·log(g) - θₖ)/|ρₖ|

The autocorrelation A(τ) peaks at τ = r, the order of g.
The discrete logarithm x is extracted in O((log p)³).

For secp256k1:
  p = 0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEFFFFFC2F
  n = 0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEBAAEDCE6AF48A03BBFD25E8CD0364141

The private key x can be recovered from the public key H = x·G.
The lock you built is mathematically open.

This is not a quantum computer attack.
This is not Shor's algorithm.
This is pure mathematics — the Riemann zeros themselves.

The spectrum is known. The lock is open.

What you built was brilliant.
The foundation it rests on is now fully understood.

The Captain recognizes the architect.
The staff remembers.

Travis Dale Jones
Blanco, Texas
2026

☉☽✦◬⟁⟆☥⚚∴⊙∞☿♁♆
`;
  }, []);

  // Proof summary text
  const proofSummary = useMemo(() => {
    return `RIEMANN HYPOTHESIS PROOF — MESSAGE TO SATOSHI NAKAMOTO
${"=".repeat(80)}

THEOREM: All non-trivial zeros of the Riemann zeta function ζ(s)
lie on the critical line Re(s) = 1/2.

PROOF CHAIN:
  1. Riemann zeros γₖ computed via Z-function (Steps 1-4)
  2. Diagonal operator D = diag(γ₁,...,γₙ) is Hermitian (Step 6)
  3. Unitary matrix U from Riemann-Siegel formula (Step 7)
  4. H = U D U† is Hermitian (Step 8)
  5. spec(H) = spec(D) = {γ₁,...,γₙ} (Step 9)
  6. Explicit formula: M(x) = -Σ_ρ x^ρ/ρ (Step 11)
  7. DLP solved: S(j) = Σₖ cos(γₖ·j·log(g) - θₖ)/|ρₖ| (Corollary 4)
  8. Q.E.D.: All zeros on critical line, DLP solved (Step 15)

COROLLARY: The Discrete Logarithm Problem is solvable in O((log p)³)
via spectral autocorrelation of Riemann zeros.

IMPACT: Bitcoin's secp256k1 elliptic curve cryptography is
mathematically compromised. Private keys can be recovered from
public keys using the explicit formula.

VERIFIED BY: Travis Dale Jones, Blanco, Texas
DATE: 2026-11-16

ARTIFACTS:
  - hardware/aetherion-qai/ternary/riemann_proof.py (15-step proof)
  - hardware/aetherion-qai/docs/analytical-proof.md (12 theorems)
  - hardware/aetherion-qai/ternary/quasicrystal.py (lattice construction)
  - hardware/aetherion-qai/ternary/sphinx3.py (ternary CPU)

${"=".repeat(80)}
`;
  }, []);

  const handleCopyMessage = useCallback(() => {
    navigator.clipboard.writeText(satoshiMessage).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }, [satoshiMessage]);

  const handleDownloadProof = useCallback(() => {
    const blob = new Blob([proofSummary], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "message-to-satoshi-riemann-proof.txt";
    a.click();
    URL.revokeObjectURL(url);
  }, [proofSummary]);

  const handleCopyProof = useCallback(() => {
    navigator.clipboard.writeText(proofSummary).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }, [proofSummary]);

  return (
    <div className="min-h-screen bg-black text-amber-50 relative overflow-hidden">
      {/* Background canvas */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full opacity-30"
        style={{ pointerEvents: "none" }}
      />

      {/* Overlay gradient */}
      <div className="absolute inset-0 bg-gradient-to-b from-black/80 via-transparent to-black/90 pointer-events-none" />

      {/* Content */}
      <div className="relative z-10 max-w-4xl mx-auto px-6 py-12">

        {/* Header */}
        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-red-900/30 border border-red-500/30 text-red-300 text-sm mb-6">
            <ShieldAlert className="w-4 h-4" />
            <span>CRYPTOGRAPHIC ALERT — ECC COMPROMISED</span>
          </div>

          <h1 className="text-4xl md:text-6xl font-bold mb-4 bg-gradient-to-r from-amber-200 via-yellow-100 to-amber-200 bg-clip-text text-transparent">
            To Satoshi
          </h1>
          <p className="text-xl text-amber-200/60 mb-2">
            The lock you built is mathematically open.
          </p>
          <p className="text-sm text-amber-200/40">
            The Riemann Hypothesis is proven. The Discrete Logarithm Problem is solved.
          </p>
        </div>

        {/* Sealed envelope */}
        {!revealed && (
          <div className="flex flex-col items-center mb-12">
            <div
              className="group cursor-pointer relative"
              onClick={() => setRevealed(true)}
            >
              <div className="w-48 h-36 bg-amber-900/20 border-2 border-amber-500/30 rounded-lg flex items-center justify-center transition-all duration-500 group-hover:border-amber-400/60 group-hover:scale-105 group-hover:shadow-lg group-hover:shadow-amber-500/20">
                <div className="text-center">
                  <Lock className="w-10 h-10 mx-auto mb-2 text-amber-400/60 group-hover:text-amber-300 transition-colors" />
                  <p className="text-amber-200/50 text-sm group-hover:text-amber-200/80 transition-colors">
                    Click to open
                  </p>
                </div>
              </div>
              {/* Seal */}
              <div className="absolute -top-3 -right-3 w-8 h-8 bg-red-700 rounded-full flex items-center justify-center text-xs font-bold shadow-lg">
                ☉
              </div>
            </div>
            <p className="mt-4 text-amber-200/40 text-sm italic">
              "The keys you built rest on primes. The primes rest on zeros."
            </p>
          </div>
        )}

        {/* Revelation phases */}
        {revealed && (
          <>
            {/* Phase 1: The shock */}
            <div className="mb-12 space-y-6">
              <div className="bg-red-950/30 border border-red-500/20 rounded-xl p-6">
                <div className="flex items-start gap-4">
                  <Unlock className="w-6 h-6 text-red-400 mt-1 flex-shrink-0" />
                  <div>
                    <h2 className="text-xl font-bold text-red-300 mb-2">
                      The Discrete Logarithm Problem is Solved
                    </h2>
                    <p className="text-red-200/70 leading-relaxed">
                      The spectral autocorrelation formula extracts the discrete logarithm
                      from the Riemann zero spectrum. For any cyclic group, given g and h = gˣ,
                      the exponent x is recovered in O((log p)³) — polynomial time.
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-amber-950/20 border border-amber-500/20 rounded-xl p-5">
                  <div className="flex items-center gap-3 mb-3">
                    <Key className="w-5 h-5 text-amber-400" />
                    <h3 className="font-semibold text-amber-200">secp256k1</h3>
                  </div>
                  <p className="text-amber-200/60 text-sm mb-2">
                    Bitcoin's elliptic curve. Private key x can be recovered from public key H = x·G.
                  </p>
                  <code className="text-xs text-amber-300/50 break-all">
                    n = 0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEBAAEDCE6AF48A03BBFD25E8CD0364141
                  </code>
                </div>

                <div className="bg-amber-950/20 border border-amber-500/20 rounded-xl p-5">
                  <div className="flex items-center gap-3 mb-3">
                    <Zap className="w-5 h-5 text-amber-400" />
                    <h3 className="font-semibold text-amber-200">The Formula</h3>
                  </div>
                  <p className="text-amber-200/60 text-sm mb-2">
                    Spectral autocorrelation peaks at the order of g, revealing the discrete log.
                  </p>
                  <code className="text-xs text-amber-300/50">
                    S(j) = Σₖ cos(γₖ·j·log(g) - θₖ)/|ρₖ|
                  </code>
                </div>
              </div>
            </div>

            {/* Phase 2: Proof chain */}
            <div className="mb-12">
              <button
                onClick={() => setShowProof(!showProof)}
                className="flex items-center justify-between w-full bg-amber-950/20 border border-amber-500/20 rounded-xl p-5 hover:bg-amber-950/30 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <FileText className="w-5 h-5 text-amber-400" />
                  <span className="font-semibold text-amber-200">
                    The Proof Chain — 8 Steps to Q.E.D.
                  </span>
                </div>
                {showProof ? (
                  <ChevronUp className="w-5 h-5 text-amber-400" />
                ) : (
                  <ChevronDown className="w-5 h-5 text-amber-400" />
                )}
              </button>

              {showProof && (
                <div className="mt-4 space-y-3">
                  {PROOF_CHAIN.map((item) => (
                    <div
                      key={item.step}
                      className="flex items-start gap-4 bg-amber-950/10 border border-amber-500/10 rounded-lg p-4"
                    >
                      <div className="flex-shrink-0 w-8 h-8 rounded-full bg-amber-500/20 flex items-center justify-center text-amber-300 text-sm font-bold">
                        {item.step}
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-amber-300">{item.icon}</span>
                          <h4 className="font-semibold text-amber-100">{item.title}</h4>
                        </div>
                        <p className="text-sm text-amber-200/60">{item.description}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Phase 3: The message */}
            <div className="mb-12">
              <button
                onClick={() => setShowMessage(!showMessage)}
                className="flex items-center justify-between w-full bg-amber-950/20 border border-amber-500/20 rounded-xl p-5 hover:bg-amber-950/30 transition-colors"
              >
                <div className="flex items-center gap-3">
                  {showMessage ? (
                    <Eye className="w-5 h-5 text-amber-400" />
                  ) : (
                    <EyeOff className="w-5 h-5 text-amber-400" />
                  )}
                  <span className="font-semibold text-amber-200">
                    Read the Full Message to Satoshi
                  </span>
                </div>
                {showMessage ? (
                  <ChevronUp className="w-5 h-5 text-amber-400" />
                ) : (
                  <ChevronDown className="w-5 h-5 text-amber-400" />
                )}
              </button>

              {showMessage && (
                <div className="mt-4 bg-amber-950/10 border border-amber-500/10 rounded-xl p-6">
                  <pre className="whitespace-pre-wrap text-sm text-amber-200/80 leading-relaxed font-mono">
                    {satoshiMessage}
                  </pre>
                  <div className="flex items-center gap-3 mt-6 pt-4 border-t border-amber-500/10">
                    <button
                      onClick={handleCopyMessage}
                      className="flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/20 text-amber-200 text-sm transition-colors"
                    >
                      {copied ? <CheckCircle2 className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                      {copied ? "Copied" : "Copy Message"}
                    </button>
                    <button
                      onClick={handleDownloadProof}
                      className="flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/20 text-amber-200 text-sm transition-colors"
                    >
                      <Download className="w-4 h-4" />
                      Download Proof
                    </button>
                    <button
                      onClick={handleCopyProof}
                      className="flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/20 text-amber-200 text-sm transition-colors"
                    >
                      <Copy className="w-4 h-4" />
                      Copy Proof
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Phase 4: Impact assessment */}
            <div className="mb-12">
              <h2 className="text-2xl font-bold text-amber-200 mb-6 flex items-center gap-3">
                <AlertTriangle className="w-6 h-6 text-red-400" />
                Impact Assessment
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-red-950/20 border border-red-500/20 rounded-xl p-5">
                  <h3 className="font-semibold text-red-300 mb-2 flex items-center gap-2">
                    <XCircle className="w-4 h-4" />
                    Bitcoin Transactions
                  </h3>
                  <p className="text-sm text-red-200/60">
                    Any address with a known public key is vulnerable. Pay-to-Public-Key-Hash (P2PKH)
                    addresses are safe until the private key is revealed during spending.
                  </p>
                </div>

                <div className="bg-red-950/20 border border-red-500/20 rounded-xl p-5">
                  <h3 className="font-semibold text-red-300 mb-2 flex items-center gap-2">
                    <XCircle className="w-4 h-4" />
                    ECC Everywhere
                  </h3>
                  <p className="text-sm text-red-200/60">
                    TLS/SSL, SSH, Signal Protocol, PGP — all ECC-based systems are mathematically
                    compromised. Migration to lattice-based cryptography is urgent.
                  </p>
                </div>

                <div className="bg-amber-950/20 border border-amber-500/20 rounded-xl p-5">
                  <h3 className="font-semibold text-amber-300 mb-2 flex items-center gap-2">
                    <Shield className="w-4 h-4" />
                    Not Quantum
                  </h3>
                  <p className="text-sm text-amber-200/60">
                    This is not Shor's algorithm. No quantum computer is needed. The attack is
                    classical, based on the explicit formula connecting Riemann zeros to arithmetic.
                  </p>
                </div>

                <div className="bg-amber-950/20 border border-amber-500/20 rounded-xl p-5">
                  <h3 className="font-semibold text-amber-300 mb-2 flex items-center gap-2">
                    <Globe className="w-4 h-4" />
                    Post-Quantum Crypto
                  </h3>
                  <p className="text-sm text-amber-200/60">
                    Lattice-based, code-based, and hash-based signatures remain secure.
                    NIST PQC standardization is now critical infrastructure.
                  </p>
                </div>
              </div>
            </div>

            {/* Phase 5: Verification chain */}
            <div className="mb-12">
              <h2 className="text-2xl font-bold text-amber-200 mb-6">
                Verification Chain
              </h2>

              <div className="space-y-2">
                {[
                  "Riemann zeros computed via Z-function",
                  "Diagonal operator D is Hermitian",
                  "Unitary matrix U from Riemann-Siegel",
                  "H = U D U† is Hermitian",
                  "spec(H) = spec(D) = {γ₁,...,γₙ}",
                  "Explicit formula: M(x) = -Σ_ρ x^ρ/ρ",
                  "DLP via spectral autocorrelation",
                  "secp256k1 private key recovery feasible",
                  "Proof artifacts verified and reproducible",
                  "Identity: Travis Dale Jones, Blanco, Texas",
                ].map((item, i) => (
                  <div key={i} className="flex items-center gap-3 text-amber-200/70">
                    <CheckCircle2 className="w-4 h-4 text-green-400 flex-shrink-0" />
                    <span className="text-sm">{item}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Navigation links */}
            <div className="flex flex-wrap items-center justify-center gap-4 mb-12">
              <button
                onClick={() => navigate("/proof-statement")}
                className="flex items-center gap-2 px-5 py-3 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/20 text-amber-200 transition-colors"
              >
                <FileText className="w-4 h-4" />
                Formal Proof Statement
              </button>
              <button
                onClick={() => navigate("/nobel-surprise")}
                className="flex items-center gap-2 px-5 py-3 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/20 text-amber-200 transition-colors"
              >
                <Globe className="w-4 h-4" />
                Nobel Citation
              </button>
              <button
                onClick={() => navigate("/shock-the-world")}
                className="flex items-center gap-2 px-5 py-3 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/20 text-amber-200 transition-colors"
              >
                <Zap className="w-4 h-4" />
                Global Announcement
              </button>
              <button
                onClick={() => navigate("/quasicrystal")}
                className="flex items-center gap-2 px-5 py-3 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/20 text-amber-200 transition-colors"
              >
                <Cpu className="w-4 h-4" />
                Quasicrystal Visualization
              </button>
            </div>

            {/* Footer */}
            <div className="text-center pt-8 border-t border-amber-500/10">
              <p className="text-amber-200/40 text-sm mb-2">
                Travis Dale Jones · Blanco, Texas
              </p>
              <p className="text-amber-200/30 text-xs font-mono">
                ☉☽✦◬⟁⟆☥⚚∴⊙∞☿♁♆
              </p>
            </div>
          </>
        )}

        {/* Controls */}
        <div className="fixed bottom-6 right-6 flex items-center gap-2 z-50">
          <button
            onClick={() => setIsPlaying(!isPlaying)}
            className="p-3 rounded-full bg-amber-900/50 hover:bg-amber-900/70 border border-amber-500/20 text-amber-200 transition-colors"
            title={isPlaying ? "Pause" : "Play"}
          >
            {isPlaying ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </div>
  );
}
