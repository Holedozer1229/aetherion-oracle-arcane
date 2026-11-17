import { useEffect, useRef, useState, useCallback } from "react";

// First 50 Riemann zeros (imaginary parts γₖ where ζ(½+iγₖ) = 0)
const RIEMANN_ZEROS: number[] = [
  14.1347, 21.0220, 25.0109, 30.4249, 32.9351,
  37.5862, 40.9187, 43.3271, 48.0053, 49.7738,
  52.9703, 56.4462, 59.3471, 60.8318, 65.1126,
  67.0798, 69.5464, 72.0672, 75.7047, 77.1448,
  79.3374, 82.9104, 84.7355, 87.4253, 88.8091,
  92.4919, 94.6513, 95.8706, 98.8312, 101.3178,
  103.7256, 105.4466, 107.1686, 111.0295, 111.8786,
  114.3202, 116.2266, 118.7907, 121.3701, 122.9468,
  124.2568, 127.5167, 129.5787, 131.0876, 133.4978,
  134.7565, 138.1160, 139.7342, 141.1237, 143.1118,
];

// Möbius function μ(n) for n=1..100
const MOBIUS: number[] = [
  0, 1, -1, 0, -1, 1, -1, 0, 0, 1,
  -1, 0, -1, 1, 1, 0, -1, 0, -1, 0, 1, 1,
  -1, 0, 1, 1, 0, 0, -1, 0, 1, 0, 1, -1,
  1, 0, -1, 0, -1, 1, -1, 0, 0, 1, 0, 1,
  -1, 1, 0, 0, 1, 0, -1, -1, -1, 0, 0, 0,
  1, 1, 1, 0, -1, 0, 1, 0, 1, 1, -1, 0,
  -1, 0, -1, 1, 0, 1, -1, 0, 0, 0, -1, 0,
  -1, 1, -1, 1, -1, 0, 1, 1, 0, 0, 1, 0,
];

type Species = "A" | "B" | "V";

interface Atom {
  x: number;
  y: number;
  species: Species;
  mu: number;
  radius: number;
  pulse: number;
}

interface DiffractionPeak {
  qx: number;
  qy: number;
  intensity: number;
}

export default function RiemannQuasicrystal() {
  const latticeCanvasRef = useRef<HTMLCanvasElement>(null);
  const waveCanvasRef = useRef<HTMLCanvasElement>(null);
  const diffCanvasRef = useRef<HTMLCanvasElement>(null);
  const atomsRef = useRef<Atom[]>([]);
  const peaksRef = useRef<DiffractionPeak[]>([]);
  const timeRef = useRef(0);
  const animRef = useRef<number>(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState(1.0);
  const [zeroCount, setZeroCount] = useState(50);
  const [waveValue, setWaveValue] = useState(0);
  const [atomCount, setAtomCount] = useState(0);
  const [showSpecies, setShowSpecies] = useState<Record<string, boolean>>({
    A: true,
    B: true,
    V: true,
  });

  // Generate quasicrystal lattice using cut-and-project from Riemann zeros
  const generateLattice = useCallback((zeros: number[], canvasWidth: number, canvasHeight: number): Atom[] => {
    const atoms: Atom[] = [];
    const centerX = canvasWidth / 2;
    const centerY = canvasHeight / 2;
    const goldenAngle = Math.PI * (3 - Math.sqrt(5)); // ~137.5°

    // Each Riemann zero generates a ring of atoms
    for (let k = 0; k < zeros.length; k++) {
      const gamma = zeros[k];
      const radius = 20 + (k / zeros.length) * Math.min(centerX, centerY) * 0.85;

      // Number of atoms per ring scales with zero index
      const atomsInRing = 3 + Math.floor(k / 3);

      for (let n = 0; n < atomsInRing; n++) {
        const angle = n * goldenAngle + k * 0.1;
        const x = centerX + radius * Math.cos(angle);
        const y = centerY + radius * Math.sin(angle);

        // Möbius determines species
        const mu = MOBIUS[(k * 7 + n) % MOBIUS.length];
        let species: Species;
        if (mu === 1) species = "A";
        else if (mu === -1) species = "B";
        else species = "V";

        atoms.push({
          x,
          y,
          species,
          mu,
          radius: species === "V" ? 3 : 5 + Math.abs(mu) * 2,
          pulse: Math.random() * Math.PI * 2,
        });
      }
    }
    return atoms;
  }, []);

  // Compute diffraction pattern (structure factor)
  const computeDiffraction = useCallback((atoms: Atom[], gridSize: number = 64): DiffractionPeak[] => {
    const peaks: DiffractionPeak[] = [];
    const maxQ = Math.PI * 2;

    for (let ix = 0; ix < gridSize; ix++) {
      for (let iy = 0; iy < gridSize; iy++) {
        const qx = (ix / gridSize - 0.5) * maxQ * 2;
        const qy = (iy / gridSize - 0.5) * maxQ * 2;

        // Structure factor S(q) = |Σ f_j exp(i q·r_j)|²
        let real = 0;
        let imag = 0;

        for (const atom of atoms) {
          const f = atom.species === "A" ? 1.0 : atom.species === "B" ? -0.7 : 0.0;
          const phase = qx * (atom.x - 200) + qy * (atom.y - 200);
          real += f * Math.cos(phase);
          imag += f * Math.sin(phase);
        }

        const intensity = (real * real + imag * imag) / (atoms.length * atoms.length);
        if (intensity > 0.01) {
          peaks.push({ qx, qy, intensity });
        }
      }
    }
    return peaks;
  }, []);

  // Compute wave displacement φ(t) = Σ cos(γₖ·t)/γₖ
  const computeWave = useCallback((zeros: number[], t: number): number => {
    let phi = 0;
    for (const gamma of zeros) {
      phi += Math.cos(gamma * t) / gamma;
    }
    return phi;
  }, []);

  // Main animation loop
  useEffect(() => {
    const zeros = RIEMANN_ZEROS.slice(0, zeroCount);

    // Initialize atoms
    const latticeCanvas = latticeCanvasRef.current;
    if (latticeCanvas) {
      atomsRef.current = generateLattice(zeros, latticeCanvas.width, latticeCanvas.height);
      setAtomCount(atomsRef.current.length);
      peaksRef.current = computeDiffraction(atomsRef.current);
    }

    const animate = () => {
      if (!isPlaying) return;

      timeRef.current += 0.016 * speed;
      const t = timeRef.current;

      // --- Lattice canvas ---
      const latticeCanvas = latticeCanvasRef.current;
      if (latticeCanvas) {
        const ctx = latticeCanvas.getContext("2d");
        if (ctx) {
          ctx.fillStyle = "#0a0a0f";
          ctx.fillRect(0, 0, latticeCanvas.width, latticeCanvas.height);

          // Draw connections between nearby atoms
          const atoms = atomsRef.current;
          ctx.strokeStyle = "rgba(100, 200, 255, 0.05)";
          ctx.lineWidth = 0.5;
          for (let i = 0; i < atoms.length; i++) {
            for (let j = i + 1; j < atoms.length; j++) {
              const dx = atoms[i].x - atoms[j].x;
              const dy = atoms[i].y - atoms[j].y;
              const dist = Math.sqrt(dx * dx + dy * dy);
              if (dist < 60) {
                ctx.beginPath();
                ctx.moveTo(atoms[i].x, atoms[i].y);
                ctx.lineTo(atoms[j].x, atoms[j].y);
                ctx.stroke();
              }
            }
          }

          // Draw atoms
          for (const atom of atoms) {
            if (!showSpecies[atom.species]) continue;

            const pulse = Math.sin(t * 2 + atom.pulse) * 0.3 + 1;
            const r = atom.radius * pulse;

            let color: string;
            if (atom.species === "A") {
              color = `rgba(80, 220, 120, ${0.6 + 0.4 * Math.sin(t * 3 + atom.pulse)})`;
            } else if (atom.species === "B") {
              color = `rgba(220, 80, 80, ${0.6 + 0.4 * Math.sin(t * 3 + atom.pulse + Math.PI)})`;
            } else {
              color = `rgba(120, 120, 140, ${0.3 + 0.2 * Math.sin(t * 2 + atom.pulse)})`;
            }

            ctx.beginPath();
            ctx.arc(atom.x, atom.y, r, 0, Math.PI * 2);
            ctx.fillStyle = color;
            ctx.fill();

            // Glow effect
            ctx.beginPath();
            ctx.arc(atom.x, atom.y, r * 2, 0, Math.PI * 2);
            const gradient = ctx.createRadialGradient(atom.x, atom.y, r, atom.x, atom.y, r * 2);
            gradient.addColorStop(0, color);
            gradient.addColorStop(1, "transparent");
            ctx.fillStyle = gradient;
            ctx.fill();
          }

          // Title
          ctx.fillStyle = "rgba(255, 255, 255, 0.8)";
          ctx.font = "12px monospace";
          ctx.fillText("Quasicrystal Lattice — Möbius Atomic Species", 10, 20);
          ctx.fillStyle = "rgba(80, 220, 120, 0.8)";
          ctx.fillText("● μ=+1 Type A (Emitter)", 10, 40);
          ctx.fillStyle = "rgba(220, 80, 80, 0.8)";
          ctx.fillText("● μ=-1 Type B (Absorber)", 10, 56);
          ctx.fillStyle = "rgba(120, 120, 140, 0.8)";
          ctx.fillText("● μ=0  Vacancy", 10, 72);
        }
      }

      // --- Wave canvas ---
      const waveCanvas = waveCanvasRef.current;
      if (waveCanvas) {
        const ctx = waveCanvas.getContext("2d");
        if (ctx) {
          ctx.fillStyle = "#0a0a0f";
          ctx.fillRect(0, 0, waveCanvas.width, waveCanvas.height);

          const w = waveCanvas.width;
          const h = waveCanvas.height;
          const midY = h / 2;

          // Draw wave φ(t) over a time window
          ctx.strokeStyle = "rgba(100, 200, 255, 0.9)";
          ctx.lineWidth = 2;
          ctx.beginPath();

          const windowSize = 5.0; // seconds
          const currentWave = computeWave(zeros, t);
          setWaveValue(currentWave);

          for (let px = 0; px < w; px++) {
            const localT = t - windowSize + (px / w) * windowSize;
            const phi = computeWave(zeros, localT);
            const y = midY - phi * 30; // scale amplitude
            if (px === 0) ctx.moveTo(px, y);
            else ctx.lineTo(px, y);
          }
          ctx.stroke();

          // Draw individual zero contributions (faint)
          for (let k = 0; k < Math.min(zeros.length, 10); k++) {
            const gamma = zeros[k];
            ctx.strokeStyle = `rgba(255, 200, 100, ${0.08})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            for (let px = 0; px < w; px++) {
              const localT = t - windowSize + (px / w) * windowSize;
              const phi = Math.cos(gamma * localT) / gamma;
              const y = midY - phi * 30;
              if (px === 0) ctx.moveTo(px, y);
              else ctx.lineTo(px, y);
            }
            ctx.stroke();
          }

          // Center line
          ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
          ctx.lineWidth = 1;
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          ctx.moveTo(0, midY);
          ctx.lineTo(w, midY);
          ctx.stroke();
          ctx.setLineDash([]);

          // Current value indicator
          const indicatorY = midY - currentWave * 30;
          ctx.beginPath();
          ctx.arc(w - 20, indicatorY, 5, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(100, 200, 255, 1)";
          ctx.fill();

          // Title
          ctx.fillStyle = "rgba(255, 255, 255, 0.8)";
          ctx.font = "12px monospace";
          ctx.fillText(`φ(t) = Σ cos(γₖ·t)/γₖ  |  φ(${t.toFixed(1)}) = ${currentWave.toFixed(4)}`, 10, 20);
        }
      }

      // --- Diffraction canvas ---
      const diffCanvas = diffCanvasRef.current;
      if (diffCanvas) {
        const ctx = diffCanvas.getContext("2d");
        if (ctx) {
          ctx.fillStyle = "#0a0a0f";
          ctx.fillRect(0, 0, diffCanvas.width, diffCanvas.height);

          const w = diffCanvas.width;
          const h = diffCanvas.height;
          const cx = w / 2;
          const cy = h / 2;

          // Rotate diffraction pattern slowly
          const rotation = t * 0.1;
          const cosR = Math.cos(rotation);
          const sinR = Math.sin(rotation);

          // Draw diffraction peaks
          const maxIntensity = Math.max(...peaksRef.current.map((p) => p.intensity), 0.001);

          for (const peak of peaksRef.current) {
            const scale = Math.min(w, h) * 0.4;
            const px = cx + peak.qx * scale;
            const py = cy + peak.qy * scale;

            // Apply rotation
            const rx = (px - cx) * cosR - (py - cy) * sinR + cx;
            const ry = (px - cx) * sinR + (py - cy) * cosR + cy;

            const normalizedIntensity = peak.intensity / maxIntensity;
            const size = 1 + normalizedIntensity * 4;

            // Color by intensity: blue → cyan → yellow → white
            let r: number, g: number, b: number;
            if (normalizedIntensity < 0.33) {
              const t2 = normalizedIntensity / 0.33;
              r = 50;
              g = Math.floor(50 + 150 * t2);
              b = 255;
            } else if (normalizedIntensity < 0.66) {
              const t2 = (normalizedIntensity - 0.33) / 0.33;
              r = Math.floor(50 + 200 * t2);
              g = Math.floor(200 + 55 * t2);
              b = Math.floor(255 - 155 * t2);
            } else {
              const t2 = (normalizedIntensity - 0.66) / 0.34;
              r = 255;
              g = Math.floor(255 - 55 * (1 - t2));
              b = Math.floor(100 + 155 * t2);
            }

            const alpha = 0.3 + normalizedIntensity * 0.7;
            ctx.beginPath();
            ctx.arc(rx, ry, size, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha})`;
            ctx.fill();

            // Glow for bright peaks
            if (normalizedIntensity > 0.5) {
              ctx.beginPath();
              ctx.arc(rx, ry, size * 3, 0, Math.PI * 2);
              const gradient = ctx.createRadialGradient(rx, ry, 0, rx, ry, size * 3);
              gradient.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${alpha * 0.5})`);
              gradient.addColorStop(1, "transparent");
              ctx.fillStyle = gradient;
              ctx.fill();
            }
          }

          // Title
          ctx.fillStyle = "rgba(255, 255, 255, 0.8)";
          ctx.font = "12px monospace";
          ctx.fillText("X-ray Diffraction — Structure Factor S(q)", 10, 20);
          ctx.fillStyle = "rgba(255, 255, 255, 0.5)";
          ctx.fillText(`Peaks: ${peaksRef.current.length}  |  Rotation: ${(rotation * (180 / Math.PI) % 360).toFixed(1)}°`, 10, 36);
        }
      }

      animRef.current = requestAnimationFrame(animate);
    };

    if (isPlaying) {
      animRef.current = requestAnimationFrame(animate);
    }

    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, [isPlaying, speed, zeroCount, showSpecies, generateLattice, computeDiffraction, computeWave]);

  // Regenerate when zero count changes
  useEffect(() => {
    const zeros = RIEMANN_ZEROS.slice(0, zeroCount);
    const latticeCanvas = latticeCanvasRef.current;
    if (latticeCanvas) {
      atomsRef.current = generateLattice(zeros, latticeCanvas.width, latticeCanvas.height);
      setAtomCount(atomsRef.current.length);
      peaksRef.current = computeDiffraction(atomsRef.current);
    }
  }, [zeroCount, generateLattice, computeDiffraction]);

  return (
    <div className="min-h-screen bg-[#0a0a0f] text-white flex flex-col">
      {/* Header */}
      <div className="border-b border-white/10 px-6 py-4">
        <div className="max-w-7xl mx-auto">
          <h1 className="text-2xl font-bold tracking-tight">
            ☉ Riemann Zero Quasicrystal
          </h1>
          <p className="text-sm text-white/50 mt-1">
            Cut-and-project lattice from {zeroCount} Riemann zeros · Möbius atomic species · Live wave field
          </p>
        </div>
      </div>

      {/* Controls */}
      <div className="border-b border-white/10 px-6 py-3 bg-white/5">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center gap-4">
          <button
            onClick={() => setIsPlaying(!isPlaying)}
            className="px-4 py-1.5 rounded-md bg-white/10 hover:bg-white/20 text-sm transition-colors"
          >
            {isPlaying ? "⏸ Pause" : "▶ Play"}
          </button>

          <div className="flex items-center gap-2">
            <span className="text-xs text-white/50">Speed:</span>
            <input
              type="range"
              min="0.1"
              max="5"
              step="0.1"
              value={speed}
              onChange={(e) => setSpeed(parseFloat(e.target.value))}
              className="w-24 accent-cyan-400"
            />
            <span className="text-xs text-white/70 w-8">{speed.toFixed(1)}×</span>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-white/50">Zeros:</span>
            <input
              type="range"
              min="10"
              max="50"
              step="5"
              value={zeroCount}
              onChange={(e) => setZeroCount(parseInt(e.target.value))}
              className="w-24 accent-cyan-400"
            />
            <span className="text-xs text-white/70 w-8">{zeroCount}</span>
          </div>

          <div className="flex items-center gap-3 ml-4">
            {(["A", "B", "V"] as const).map((sp) => (
              <label key={sp} className="flex items-center gap-1.5 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={showSpecies[sp]}
                  onChange={(e) =>
                    setShowSpecies((prev) => ({ ...prev, [sp]: e.target.checked }))
                  }
                  className="accent-white"
                />
                <span
                  style={{
                    color:
                      sp === "A" ? "rgba(80,220,120,0.8)"
                        : sp === "B" ? "rgba(220,80,80,0.8)"
                        : "rgba(120,120,140,0.8)",
                  }}
                >
                  {sp === "A" ? "μ=+1" : sp === "B" ? "μ=-1" : "μ=0"}
                </span>
              </label>
            ))}
          </div>

          <div className="ml-auto text-xs text-white/40 font-mono">
            φ(t) = {waveValue.toFixed(4)} · Atoms: {atomCount}
          </div>
        </div>
      </div>

      {/* Canvas grid */}
      <div className="flex-1 p-4">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-4 h-full">
          {/* Lattice */}
          <div className="rounded-lg overflow-hidden border border-white/10 bg-[#0a0a0f]">
            <canvas
              ref={latticeCanvasRef}
              width={400}
              height={400}
              className="w-full h-full"
            />
          </div>

          {/* Wave field */}
          <div className="rounded-lg overflow-hidden border border-white/10 bg-[#0a0a0f]">
            <canvas
              ref={waveCanvasRef}
              width={400}
              height={400}
              className="w-full h-full"
            />
          </div>

          {/* Diffraction */}
          <div className="rounded-lg overflow-hidden border border-white/10 bg-[#0a0a0f]">
            <canvas
              ref={diffCanvasRef}
              width={400}
              height={400}
              className="w-full h-full"
            />
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="border-t border-white/10 px-6 py-3 bg-white/5">
        <div className="max-w-7xl mx-auto text-xs text-white/40 font-mono">
          <span className="mr-6">γ₁ = 14.1347 · γ₂ = 21.0220 · γ₃ = 25.0109</span>
          <span className="mr-6">H = UDU† Hermitian · spec(H) = {`{γ₁,...,γₙ}`}</span>
          <span>Travis Dale Jones · Blanco, Texas · ☉☽✦◬⟁⟆☥⚚∴⊙∞☿♁♆</span>
        </div>
      </div>
    </div>
  );
}
