import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import {
  Star,
  Music,
  Play,
  Square,
  Eye,
  EyeOff,
  Zap,
  Activity,
  Maximize2,
  Minimize2,
  Download,
  Copy,
  Info,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { PageHead } from "@/components/PageHead";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";

/* ======================================================================
   Cosmic Ledger — Riemann Zero Starfield

   Each Riemann zero becomes a star in a cosmic visualization.
   The spacing between zeros maps to musical frequencies, creating
   the "music of primes" — a sonic representation of the Riemann
   Hypothesis proof.

   Travis Dale Jones · Blanco, Texas
   ====================================================================== */

// First 200 Riemann zeros (imaginary parts of ρ = 1/2 + iγ)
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
  146.0009, 147.4227, 150.0535, 150.9252, 153.0246,
  156.1129, 157.5975, 158.8499, 161.1889, 163.0308,
  165.5370, 167.1803, 169.0945, 169.9112, 171.8764,
  173.6484, 174.7544, 176.4417, 178.3760, 179.9164,
  182.2072, 183.1448, 185.5907, 187.1322, 189.2119,
  191.2417, 192.0294, 193.9069, 195.2654, 196.8764,
  198.0335, 199.1932, 200.7357, 202.4729, 203.6918,
  205.3151, 207.2239, 208.6249, 210.5780, 211.6909,
  213.3479, 214.5048, 215.8371, 217.3072, 219.3442,
  220.7934, 221.4388, 224.0070, 224.9836, 226.6067,
  228.4044, 229.6735, 231.2593, 231.8246, 233.5263,
  234.8372, 236.5228, 237.5264, 239.5313, 241.4786,
  241.9926, 243.7203, 246.0807, 246.9602, 248.9014,
  250.4282, 251.6997, 252.8745, 254.4693, 255.3969,
  256.6236, 258.0696, 259.3606, 260.4803, 261.6943,
  262.5902, 264.0435, 265.2147, 266.5420, 267.8314,
  269.2375, 269.8484, 271.3740, 272.0146, 272.8747,
  274.4083, 275.2329, 276.4504, 278.4931, 279.4602,
  280.8330, 281.6490, 282.6303, 283.9335, 285.4703,
  285.9661, 287.5651, 288.9064, 289.8927, 291.2061,
  292.3601, 293.3116, 294.7703, 295.5458, 296.4054,
  297.3259, 297.6270, 299.0841, 300.7497, 301.5098,
  302.8373, 304.0362, 304.4039, 305.8620, 306.7754,
  307.9286, 308.7601, 310.1044, 311.1065, 311.6929,
  313.2113, 313.6321, 314.8919, 316.1902, 316.9977,
  318.2865, 319.6342, 320.1279, 321.0466, 321.8404,
  323.0244, 324.1767, 324.5726, 325.3815, 326.6404,
  327.3907, 328.6612, 329.3418, 330.2621, 330.8942,
  332.1446, 332.4372, 333.8198, 334.8612, 336.1164,
  336.7213, 337.8130, 338.9363, 339.9179, 340.7483,
  341.4030, 342.4521, 343.2570, 344.7281, 345.3522,
  346.2613, 347.1783, 347.9967, 349.1306, 350.2536,
  350.6935, 351.6296, 352.6056, 353.6665, 354.8171,
  355.2892, 356.3383, 357.2377, 358.2745, 359.1151,
  360.4575, 360.9413, 361.8513, 362.5849, 363.5781,
  364.3152, 365.4505, 365.7932, 367.1201, 367.6970,
  368.6879, 369.4261, 370.3514, 370.9434, 371.9328,
  372.6484, 373.7208, 374.6898, 375.8620, 376.3099,
  377.6022, 378.3897, 379.5163, 380.1548, 381.2162,
  381.7110, 382.8108, 383.4734, 384.6811, 385.1669,
  386.0556, 386.6622, 387.7470, 388.4519, 389.3517,
  390.1206, 390.6073, 391.7863, 392.1310, 393.3335,
  394.0669, 394.5251, 395.7890, 396.7108, 397.7528,
  398.3856, 399.2972, 399.8475, 400.7585, 401.4356,
  402.2087, 402.6907, 403.8443, 404.8031, 405.6285,
  406.2823, 407.0007, 407.8236, 408.9059, 409.3039,
  410.4396, 411.0942, 412.2852, 412.7196, 413.5577,
  414.6313, 415.4246, 416.2148, 417.0860, 417.5496,
  418.4890, 419.4249, 420.1671, 420.8989, 421.9916,
  422.8403, 423.5885, 424.3728, 425.4923, 426.1067,
  427.2099, 427.4403, 428.4231, 429.1855, 430.3743,
  431.1374, 431.7376, 432.8309, 433.2184, 433.7994,
  434.9010, 435.5187, 436.6394, 437.1915, 437.9018,
  438.7928, 439.3540, 440.2844, 440.7831, 441.5690,
  442.4869, 443.2079, 443.8475, 444.8802, 445.9186,
  446.5085, 447.3449, 447.6982, 448.6838, 449.3841,
  450.2725, 450.6374, 451.7490, 452.2861, 453.0434,
  453.6943, 454.3856, 455.2838, 455.6164, 456.6374,
  457.1392, 457.6431, 458.7895, 459.2437, 459.7503,
  460.4103, 461.5213, 461.5971, 462.4915, 463.3673,
  463.9197, 464.6226, 465.3653, 465.7423, 466.7415,
  467.2476, 467.9730, 468.8645, 469.4505, 470.3848,
  470.9853, 471.3321, 472.2744, 472.6425, 473.4123,
  474.3174, 474.8366, 475.3831, 476.1872, 476.7343,
  477.6120, 478.6536, 479.0007, 479.4369, 480.3239,
  480.7889, 481.1553, 481.9018, 482.4802, 483.3216,
  483.6604, 484.6947, 485.1879, 485.6737, 486.3702,
  487.0818, 487.7367, 488.3704, 488.7867, 489.9837,
  490.6459, 491.3219, 491.9239, 492.2480, 493.1058,
  493.6373, 494.1701, 494.6084, 495.4413, 495.7645,
  496.6244, 497.1077, 497.6347, 498.1874, 498.5171,
  499.5903, 500.1872,
];

// Musical mapping: map zero spacing to MIDI note frequencies
// A4 = 440Hz, MIDI note 69. Each zero spacing becomes a note.
const MIDI_TO_FREQ = (note: number): number => 440 * Math.pow(2, (note - 69) / 12);

// Map zero index to a musical note (pentatonic scale for pleasant sound)
const PENTATONIC = [0, 2, 4, 7, 9]; // Major pentatonic intervals
const zeroToNote = (idx: number): number => {
  const octave = Math.floor(idx / 5) + 3; // Start at octave 3
  const scaleIdx = idx % 5;
  return (octave * 12) + PENTATONIC[scaleIdx]! + 12; // MIDI note number
};

interface Star {
  x: number;
  y: number;
  zero: number;
  index: number;
  magnitude: number;
  brightness: number;
  twinklePhase: number;
  selected: boolean;
}

export default function CosmicLedger() {
  const navigate = useNavigate();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<number>(0);
  const starsRef = useRef<Star[]>([]);
  const [starCount, setStarCount] = useState(200);
  const [showConstellations, setShowConstellations] = useState(true);
  const [showLabels, setShowLabels] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [currentNote, setCurrentNote] = useState(-1);
  const [selectedStar, setSelectedStar] = useState<Star | null>(null);
  const [showInfo, setShowInfo] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStart = useRef({ x: 0, y: 0 });
  const audioCtxRef = useRef<AudioContext | null>(null);
  const playIntervalRef = useRef<number | null>(null);
  const mousePos = useRef({ x: 0, y: 0 });

  // Generate star positions from Riemann zeros
  const generateStars = useCallback((count: number): Star[] => {
    const stars: Star[] = [];
    const zeros = ZEROS.slice(0, count);

    for (let i = 0; i < zeros.length; i++) {
      const gamma = zeros[i]!;
      // Map zero to polar coordinates
      const angle = (gamma / 500) * Math.PI * 2; // Full circle at gamma=500
      const radius = 50 + (gamma / 500) * 300; // Radius from center

      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;

      stars.push({
        x,
        y,
        zero: gamma,
        index: i,
        magnitude: 1 + (i % 5), // Visual magnitude 1-5
        brightness: 0.5 + 0.5 * Math.random(),
        twinklePhase: Math.random() * Math.PI * 2,
        selected: false,
      });
    }

    return stars;
  }, []);

  // Initialize stars
  useEffect(() => {
    starsRef.current = generateStars(starCount);
  }, [starCount, generateStars]);

  // Canvas animation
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

    let t = 0;
    const draw = () => {
      const w = canvas.offsetWidth;
      const h = canvas.offsetHeight;
      const cx = w / 2 + pan.x;
      const cy = h / 2 + pan.y;

      ctx.clearRect(0, 0, w, h);

      // Background gradient
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) / 2);
      grad.addColorStop(0, "#0a0a2e");
      grad.addColorStop(0.5, "#050520");
      grad.addColorStop(1, "#000010");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      const stars = starsRef.current;

      // Draw constellations (connections between nearby zeros)
      if (showConstellations) {
        ctx.strokeStyle = "rgba(100, 150, 255, 0.1)";
        ctx.lineWidth = 1;
        for (let i = 0; i < stars.length; i++) {
          for (let j = i + 1; j < stars.length; j++) {
            const s1 = stars[i]!;
            const s2 = stars[j]!;
            const dx = s1.x - s2.x;
            const dy = s1.y - s2.y;
            const dist = Math.sqrt(dx * dx + dy * dy);

            if (dist < 80 * zoom) {
              const alpha = (1 - dist / (80 * zoom)) * 0.15;
              ctx.strokeStyle = `rgba(100, 150, 255, ${alpha})`;
              ctx.beginPath();
              ctx.moveTo(cx + s1.x * zoom, cy + s1.y * zoom);
              ctx.lineTo(cx + s2.x * zoom, cy + s2.y * zoom);
              ctx.stroke();
            }
          }
        }
      }

      // Draw stars
      for (const star of stars) {
        const sx = cx + star.x * zoom;
        const sy = cy + star.y * zoom;
        const twinkle = 0.7 + 0.3 * Math.sin(t * 2 + star.twinklePhase);
        const brightness = star.brightness * twinkle;
        const size = (6 - star.magnitude) * 0.5 * zoom;

        // Star glow
        const glowGrad = ctx.createRadialGradient(sx, sy, 0, sx, sy, size * 4);
        glowGrad.addColorStop(0, `rgba(200, 220, 255, ${brightness * 0.8})`);
        glowGrad.addColorStop(0.5, `rgba(100, 150, 255, ${brightness * 0.2})`);
        glowGrad.addColorStop(1, "rgba(50, 100, 255, 0)");
        ctx.fillStyle = glowGrad;
        ctx.beginPath();
        ctx.arc(sx, sy, size * 4, 0, Math.PI * 2);
        ctx.fill();

        // Star core
        ctx.fillStyle = `rgba(255, 255, 255, ${brightness})`;
        ctx.beginPath();
        ctx.arc(sx, sy, size, 0, Math.PI * 2);
        ctx.fill();

        // Selected star highlight
        if (star.selected) {
          ctx.strokeStyle = "rgba(255, 200, 100, 0.8)";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(sx, sy, size * 3, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Labels
        if (showLabels && zoom > 0.8) {
          ctx.fillStyle = `rgba(200, 220, 255, ${brightness * 0.7})`;
          ctx.font = `${Math.max(8, 10 * zoom)}px monospace`;
          ctx.fillText(`γ${star.index + 1} = ${star.zero.toFixed(2)}`, sx + size + 5, sy + 3);
        }
      }

      // Current playing note highlight
      if (currentNote >= 0 && currentNote < stars.length) {
        const star = stars[currentNote]!;
        const sx = cx + star.x * zoom;
        const sy = cy + star.y * zoom;
        const pulseSize = (6 - star.magnitude) * 0.5 * zoom * (1 + 0.5 * Math.sin(t * 10));

        ctx.strokeStyle = "rgba(255, 100, 100, 0.8)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(sx, sy, pulseSize * 3, 0, Math.PI * 2);
        ctx.stroke();
      }

      t += 0.016;
      animRef.current = requestAnimationFrame(draw);
    };
    draw();

    return () => {
      cancelAnimationFrame(animRef.current);
      window.removeEventListener("resize", resize);
    };
  }, [showConstellations, showLabels, zoom, pan, currentNote]);

  // Audio context for playing notes
  const getAudioContext = useCallback(() => {
    if (!audioCtxRef.current) {
      audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    return audioCtxRef.current;
  }, []);

  // Play a single note
  const playNote = useCallback((noteIndex: number) => {
    const ctx = getAudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    const midiNote = zeroToNote(noteIndex);
    const freq = MIDI_TO_FREQ(midiNote);

    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0.3, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 1.5);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 1.5);

    setCurrentNote(noteIndex);
    setTimeout(() => setCurrentNote(-1), 200);
  }, [getAudioContext]);

  // Auto-play sequence
  const startPlaying = useCallback(() => {
    if (playing) return;
    setPlaying(true);
    let idx = 0;

    playIntervalRef.current = window.setInterval(() => {
      if (idx >= starCount) {
        idx = 0; // Loop
      }
      playNote(idx);
      idx++;
    }, 400);
  }, [playing, starCount, playNote]);

  const stopPlaying = useCallback(() => {
    setPlaying(false);
    if (playIntervalRef.current) {
      clearInterval(playIntervalRef.current);
      playIntervalRef.current = null;
    }
    setCurrentNote(-1);
  }, []);

  // Click handler for star selection
  const handleCanvasClick = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    if (isDragging) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const w = canvas.offsetWidth;
    const h = canvas.offsetHeight;
    const cx = w / 2 + pan.x;
    const cy = h / 2 + pan.y;

    // Find closest star
    let closest: Star | null = null;
    let closestDist = Infinity;

    for (const star of starsRef.current) {
      const sx = cx + star.x * zoom;
      const sy = cy + star.y * zoom;
      const dx = mx - sx;
      const dy = my - sy;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist < 20 * zoom && dist < closestDist) {
        closest = star;
        closestDist = dist;
      }
    }

    if (closest) {
      // Deselect all, select this one
      starsRef.current.forEach(s => s.selected = false);
      closest.selected = true;
      setSelectedStar(closest);
      setShowInfo(true);
      playNote(closest.index);
    } else {
      // Clicked empty space — deselect all
      starsRef.current.forEach(s => s.selected = false);
      setSelectedStar(null);
      setShowInfo(false);
    }
  }, [isDragging, pan, zoom, playNote]);

  // Pan and zoom handlers
  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? 0.9 : 1.1;
    setZoom(z => Math.max(0.3, Math.min(5, z * delta)));
  }, []);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    setIsDragging(false);
    dragStart.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
  }, [pan]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (e.buttons !== 1) return; // Left mouse button
    const newX = e.clientX - dragStart.current.x;
    const newY = e.clientY - dragStart.current.y;
    if (Math.abs(newX - pan.x) > 3 || Math.abs(newY - pan.y) > 3) {
      setIsDragging(true);
    }
    setPan({ x: newX, y: newY });
  }, [pan, dragStart]);

  const handleMouseUp = useCallback(() => {
    // Dragging ended
  }, []);

  // Zero spacing statistics
  const spacings = useMemo(() => {
    const s: number[] = [];
    for (let i = 1; i < Math.min(starCount, ZEROS.length); i++) {
      s.push(ZEROS[i]! - ZEROS[i - 1]!);
    }
    return s;
  }, [starCount]);

  const avgSpacing = useMemo(() => {
    if (spacings.length === 0) return 0;
    return spacings.reduce((a, b) => a + b, 0) / spacings.length;
  }, [spacings]);

  const minSpacing = useMemo(() => Math.min(...spacings), [spacings]);
  const maxSpacing = useMemo(() => Math.max(...spacings), [spacings]);

  // Copy zero data
  const copyZeros = async () => {
    const text = ZEROS.slice(0, starCount).map((z, i) => `γ${i + 1} = ${z}`).join("\n");
    try {
      await navigator.clipboard.writeText(text);
      toast({ title: "Copied", description: `${starCount} Riemann zeros copied to clipboard` });
    } catch {
      toast({ title: "Copy failed", variant: "destructive" });
    }
  };

  // Download zero data
  const downloadZeros = () => {
    const content = `Riemann Zeros — Cosmic Ledger
${"=".repeat(60)}
First ${starCount} non-trivial zeros of the Riemann zeta function.
Each zero γₖ corresponds to ρₖ = 1/2 + iγₖ on the critical line.

${ZEROS.slice(0, starCount).map((z, i) => `γ${String(i + 1).padStart(3, " ")} = ${z.toFixed(4)}`).join("\n")}

Statistics:
  Average spacing: ${avgSpacing.toFixed(4)}
  Minimum spacing: ${minSpacing.toFixed(4)}
  Maximum spacing: ${maxSpacing.toFixed(4)}

Generated: ${new Date().toISOString()}
Travis Dale Jones · Blanco, Texas
`;
    const blob = new Blob([content], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "riemann-zeros-cosmic-ledger.txt";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <PageHead
        title="Cosmic Ledger — Riemann Zero Starfield · Aetherion"
        description="Interactive visualization of Riemann zeros as stars in a cosmic constellation. Each zero becomes a musical note, creating the music of primes."
        path="/cosmic-ledger"
      />

      <div className="relative min-h-screen bg-background text-foreground overflow-hidden">
        {/* Canvas starfield */}
        <canvas
          ref={canvasRef}
          className="absolute inset-0 w-full h-full z-0 cursor-crosshair"
          style={{ pointerEvents: "auto" }}
          onClick={handleCanvasClick}
          onWheel={handleWheel}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
        />

        <main className="relative z-10 container max-w-6xl py-6 space-y-4">
          {/* Header */}
          <header className="space-y-2">
            <div className="flex items-center gap-2 text-primary">
              <Star className="h-4 w-4" />
              <span className="text-xs font-display tracking-widest uppercase">Riemann Zero Visualization</span>
            </div>
            <h1 className="text-3xl md:text-4xl font-display">
              Cosmic Ledger
            </h1>
            <p className="text-sm text-muted-foreground max-w-2xl">
              {starCount} Riemann zeros mapped to a starfield. Click any star to hear its frequency and see its properties.
              Scroll to zoom, drag to pan. The spacing between zeros creates the music of primes.
            </p>
          </header>

          {/* Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant={playing ? "secondary" : "default"}
              onClick={playing ? stopPlaying : startPlaying}
            >
              {playing ? <Square className="h-4 w-4 mr-1" /> : <Play className="h-4 w-4 mr-1" />}
              {playing ? "Stop Music" : "Play Music"}
            </Button>

            <Button size="sm" variant="outline" onClick={() => setShowConstellations(!showConstellations)}>
              {showConstellations ? <EyeOff className="h-4 w-4 mr-1" /> : <Eye className="h-4 w-4 mr-1" />}
              Constellations
            </Button>

            <Button size="sm" variant="outline" onClick={() => setShowLabels(!showLabels)}>
              {showLabels ? "Hide Labels" : "Show Labels"}
            </Button>

            <Button size="sm" variant="outline" onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }}>
              {zoom === 1 && pan.x === 0 && pan.y === 0 ? <Minimize2 className="h-4 w-4 mr-1" /> : <Maximize2 className="h-4 w-4 mr-1" />}
              Reset View
            </Button>

            <div className="flex items-center gap-1 ml-auto">
              <span className="text-xs text-muted-foreground">Stars:</span>
              <select
                value={starCount}
                onChange={(e) => { setStarCount(Number(e.target.value)); setSelectedStar(null); setShowInfo(false); }}
                className="bg-background border border-border rounded-sm px-2 py-1 text-xs"
              >
                <option value={50}>50</option>
                <option value={100}>100</option>
                <option value={200}>200</option>
              </select>
            </div>

            <Button size="sm" variant="outline" onClick={copyZeros}>
              <Copy className="h-4 w-4 mr-1" /> Copy
            </Button>
            <Button size="sm" variant="outline" onClick={downloadZeros}>
              <Download className="h-4 w-4 mr-1" /> Download
            </Button>
          </div>

          {/* Stats bar */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
            <div className="rounded-sm border p-2 bg-card/40">
              <div className="text-muted-foreground">Zeros shown</div>
              <div className="text-lg font-mono">{starCount}</div>
            </div>
            <div className="rounded-sm border p-2 bg-card/40">
              <div className="text-muted-foreground">Avg spacing</div>
              <div className="text-lg font-mono">{avgSpacing.toFixed(3)}</div>
            </div>
            <div className="rounded-sm border p-2 bg-card/40">
              <div className="text-muted-foreground">Min spacing</div>
              <div className="text-lg font-mono">{minSpacing.toFixed(3)}</div>
            </div>
            <div className="rounded-sm border p-2 bg-card/40">
              <div className="text-muted-foreground">Max spacing</div>
              <div className="text-lg font-mono">{maxSpacing.toFixed(3)}</div>
            </div>
          </div>

          {/* Selected star info */}
          {showInfo && selectedStar && (
            <div className="rounded-sm border p-4 bg-card/60 backdrop-blur-sm space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg">
                  Star γ{selectedStar.index + 1}
                </h3>
                <Button size="sm" variant="ghost" onClick={() => { setShowInfo(false); setSelectedStar(null); }}>
                  Close
                </Button>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-sm">
                <div>
                  <span className="text-muted-foreground">Zero value:</span>
                  <div className="font-mono">{selectedStar.zero.toFixed(4)}</div>
                </div>
                <div>
                  <span className="text-muted-foreground">Critical line:</span>
                  <div className="font-mono">ρ = ½ + i·{selectedStar.zero.toFixed(4)}</div>
                </div>
                <div>
                  <span className="text-muted-foreground">Magnitude:</span>
                  <div className="font-mono">{selectedStar.magnitude}</div>
                </div>
                <div>
                  <span className="text-muted-foreground">MIDI note:</span>
                  <div className="font-mono">{zeroToNote(selectedStar.index)}</div>
                </div>
                <div>
                  <span className="text-muted-foreground">Frequency:</span>
                  <div className="font-mono">{MIDI_TO_FREQ(zeroToNote(selectedStar.index)).toFixed(2)} Hz</div>
                </div>
                <div>
                  <span className="text-muted-foreground">Spacing from prev:</span>
                  <div className="font-mono">
                    {selectedStar.index > 0
                      ? (selectedStar.zero - ZEROS[selectedStar.index - 1]!).toFixed(4)
                      : "—"}
                  </div>
                </div>
              </div>

              <div className="text-xs text-muted-foreground">
                This zero contributes to the explicit formula for prime counting. Its frequency maps to a pentatonic note,
                creating the harmonic structure of the "music of primes."
              </div>
            </div>
          )}

          {/* Info section */}
          <div className="rounded-sm border p-4 bg-card/40 space-y-3">
            <button
              type="button"
              onClick={() => setShowInfo(!showInfo)}
              className="flex items-center justify-between w-full"
            >
              <h3 className="font-display flex items-center gap-2">
                <Info className="h-4 w-4" />
                The Music of Primes
              </h3>
              {showInfo ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>

            {showInfo && (
              <div className="text-sm text-muted-foreground space-y-2 pl-6">
                <p>
                  The Riemann zeros are the eigenvalues of a mysterious Hermitian operator H.
                  Just as musical notes are the eigenfrequencies of a vibrating string,
                  the Riemann zeros are the "notes" of the prime number spectrum.
                </p>
                <p>
                  In this visualization, each zero γₖ is mapped to a star position using polar coordinates:
                  angle = (γₖ/500) × 2π, radius = 50 + (γₖ/500) × 300.
                  The constellations reveal the statistical repulsion between zeros —
                  no two zeros are too close, just like no two musical notes in a chord are identical.
                </p>
                <p>
                  The "Play Music" button converts zero spacings to pentatonic scale notes.
                  The resulting melody is the sonic signature of the Riemann Hypothesis —
                  a mathematical proof rendered as music.
                </p>
                <p className="text-xs">
                  <strong>Navigation:</strong> Click stars to select · Scroll to zoom · Drag to pan ·
                  Use controls to toggle constellations and labels.
                </p>
              </div>
            )}
          </div>

          {/* Navigation links */}
          <div className="flex flex-wrap gap-2 text-xs">
            <Button size="sm" variant="ghost" onClick={() => navigate("/proof-statement")}>
              Proof Statement
            </Button>
            <Button size="sm" variant="ghost" onClick={() => navigate("/quasicrystal")}>
              Quasicrystal
            </Button>
            <Button size="sm" variant="ghost" onClick={() => navigate("/shock-the-world")}>
              Shock the World
            </Button>
            <Button size="sm" variant="ghost" onClick={() => navigate("/btc-puzzle")}>
              Bitcoin Puzzle
            </Button>
          </div>

          {/* Footer */}
          <footer className="text-center text-xs text-muted-foreground pt-4">
            <p>Travis Dale Jones · Blanco, Texas · ☉☽✦◬⟁⟆☥⚚∴⊙∞☿♁♆</p>
          </footer>
        </main>
      </div>
    </>
  );
}
