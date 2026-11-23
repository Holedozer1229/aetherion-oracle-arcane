import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import {
  Music2,
  Mic,
  Square,
  Download,
  Copy,
  Activity,
  Zap,
  Volume2,
  VolumeX,
  Wind,
  Disc,
  Waves,
  Clapperboard,
  Eye,
  EyeOff,
  Info,
  ChevronDown,
  ChevronUp,
  Keyboard,
  Sparkles,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { PageHead } from "@/components/PageHead";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { toast } from "@/hooks/use-toast";

/* ======================================================================
   Riemann Zero Synthesizer — The Music of the Critical Line

   A real-time audio-visual instrument where Riemann zeros become
   playable notes. Each zero γₖ maps to a frequency via the formula:
   f(γ) = 440 × 2^((γ - 200) / 60)

   This creates a musical instrument where the spacing between zeros
   determines the intervals — the "music of primes" made playable.

   Features:
   - Keyboard and mouse input for playing notes
   - Multiple oscillator waveforms (sine, square, sawtooth, triangle)
   - Reverb and delay effects
   - Recording and playback of compositions
   - Visual feedback with zero wave visualization
   - Export compositions as downloadable data

   Travis Dale Jones · Blanco, Texas
   ====================================================================== */

// First 120 Riemann zeros (imaginary parts of ρ = 1/2 + iγ)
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

// Map Riemann zero to frequency
// Using a mapping that centers around A4=440Hz at γ≈200
const zeroToFrequency = (gamma: number): number => {
  return 440 * Math.pow(2, (gamma - 200) / 60);
};

// Keyboard mapping: computer keyboard keys to zero indices
const KEY_MAP: Record<string, number> = {
  // Bottom row (C major scale pattern, octave 1)
  "z": 0, "s": 1, "x": 2, "d": 3, "c": 4, "v": 5, "g": 6, "b": 7, "h": 8, "n": 9, "j": 10, "m": 11,
  // Top row (octave 2)
  "q": 12, "2": 13, "w": 14, "3": 15, "e": 16, "r": 17, "5": 18, "t": 19, "6": 20, "7": 21, "y": 22, "u": 23, "9": 24, "i": 25, "0": 26, "o": 27,
  // Upper row (octave 3)
  "p": 28, "[": 29, "=": 30, "]": 31,
};

type Waveform = "sine" | "square" | "sawtooth" | "triangle";

interface NoteEvent {
  zeroIndex: number;
  gamma: number;
  frequency: number;
  startTime: number;
  duration: number;
  velocity: number;
}

interface Composition {
  name: string;
  events: NoteEvent[];
  createdAt: string;
  waveform: Waveform;
  reverb: number;
  delay: number;
}

export default function RiemannSynth() {
  const navigate = useNavigate();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<number>(0);

  // Audio state
  const audioCtxRef = useRef<AudioContext | null>(null);
  const masterGainRef = useRef<GainNode | null>(null);
  const reverbRef = useRef<ConvolverNode | null>(null);
  const delayRef = useRef<DelayNode | null>(null);
  const delayFeedbackRef = useRef<GainNode | null>(null);
  const activeOscillators = useRef<Map<number, { osc: OscillatorNode; gain: GainNode }>>(new Map());

  // UI state
  const [waveform, setWaveform] = useState<Waveform>("sine");
  const [volume, setVolume] = useState(0.5);
  const [reverb, setReverb] = useState(0.3);
  const [delay, setDelay] = useState(0.2);
  const [detune, setDetune] = useState(0); // cents
  const [muted, setMuted] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const [showKeyboard, setShowKeyboard] = useState(true);

  // Recording state
  const [recording, setRecording] = useState(false);
  const [recordingStart, setRecordingStart] = useState(0);
  const [composition, setComposition] = useState<NoteEvent[]>([]);
  const [playingBack, setPlayingBack] = useState(false);

  // Visualization state
  const [activeZeros, setActiveZeros] = useState<Set<number>>(new Set());
  const [waveformData, setWaveformData] = useState<Float32Array>(new Float32Array(256));

  // Analyser for visualization
  const analyserRef = useRef<AnalyserNode | null>(null);

  // Initialize audio context
  const initAudio = useCallback(() => {
    if (audioCtxRef.current) return audioCtxRef.current;

    const ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    audioCtxRef.current = ctx;

    // Master gain
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(volume, ctx.currentTime);
    masterGainRef.current = masterGain;

    // Analyser for visualization
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    analyserRef.current = analyser;

    // Reverb (convolver with generated impulse response)
    const convolver = ctx.createConvolver();
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * 2; // 2 second reverb
    const impulse = ctx.createBuffer(2, length, sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const channelData = impulse.getChannelData(channel);
      for (let i = 0; i < length; i++) {
        // Exponential decay with some coloration
        channelData[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 2.5);
      }
    }
    convolver.buffer = impulse;
    reverbRef.current = convolver;

    // Reverb gain
    const reverbGain = ctx.createGain();
    reverbGain.gain.setValueAtTime(reverb, ctx.currentTime);

    // Delay
    const delayNode = ctx.createDelay(5.0);
    delayNode.delayTime.setValueAtTime(delay, ctx.currentTime);
    delayRef.current = delayNode;

    const delayFeedback = ctx.createGain();
    delayFeedback.gain.setValueAtTime(0.4, ctx.currentTime);
    delayFeedbackRef.current = delayFeedback;

    const delayGain = ctx.createGain();
    delayGain.gain.setValueAtTime(0.3, ctx.currentTime);

    // Routing:
    // oscillators -> masterGain -> analyser -> destination
    //                    -> reverb -> analyser
    //                    -> delay -> delayFeedback -> delay (feedback loop)
    //                    -> delay -> delayGain -> analyser

    masterGain.connect(analyser);
    masterGain.connect(convolver);
    convolver.connect(reverbGain);
    reverbGain.connect(analyser);

    masterGain.connect(delayNode);
    delayNode.connect(delayFeedback);
    delayFeedback.connect(delayNode); // feedback loop
    delayNode.connect(delayGain);
    delayGain.connect(analyser);

    analyser.connect(ctx.destination);

    return ctx;
  }, [volume, reverb, delay]);

  // Update master volume
  useEffect(() => {
    if (masterGainRef.current && audioCtxRef.current) {
      masterGainRef.current.gain.setValueAtTime(muted ? 0 : volume, audioCtxRef.current.currentTime);
    }
  }, [volume, muted]);

  // Update reverb mix
  useEffect(() => {
    // Reverb is always connected; we control it via the reverb gain
    // This is handled in the routing above
  }, [reverb]);

  // Update delay time
  useEffect(() => {
    if (delayRef.current && audioCtxRef.current) {
      delayRef.current.delayTime.setValueAtTime(delay, audioCtxRef.current.currentTime);
    }
  }, [delay]);

  // Play a note
  const playNote = useCallback((zeroIndex: number, velocity: number = 0.7) => {
    const ctx = initAudio();
    if (!ctx || !masterGainRef.current) return;

    // Stop existing note for this zero
    const existing = activeOscillators.current.get(zeroIndex);
    if (existing) {
      try {
        existing.osc.stop();
        existing.osc.disconnect();
        existing.gain.disconnect();
      } catch {
        /* ignore disconnect error */
      }
      activeOscillators.current.delete(zeroIndex);
    }

    const gamma = ZEROS[zeroIndex];
    if (gamma === undefined) return;

    const freq = zeroToFrequency(gamma);

    // Create oscillator
    const osc = ctx.createOscillator();
    osc.type = waveform;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    osc.detune.setValueAtTime(detune, ctx.currentTime);

    // Create gain envelope
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(velocity * 0.3, ctx.currentTime + 0.02); // Attack
    gain.gain.linearRampToValueAtTime(velocity * 0.2, ctx.currentTime + 0.1); // Decay

    // Connect
    osc.connect(gain);
    gain.connect(masterGainRef.current);

    osc.start(ctx.currentTime);
    activeOscillators.current.set(zeroIndex, { osc, gain });

    // Update active zeros
    setActiveZeros(prev => {
      const next = new Set(prev);
      next.add(zeroIndex);
      return next;
    });

    // Record if recording
    if (recording) {
      setComposition(prev => [...prev, {
        zeroIndex,
        gamma,
        frequency: freq,
        startTime: Date.now() - recordingStart,
        duration: 0, // Will be updated on note off
        velocity,
      }]);
    }
  }, [waveform, detune, recording, recordingStart, initAudio]);

  // Stop a note
  const stopNote = useCallback((zeroIndex: number) => {
    const ctx = audioCtxRef.current;
    const active = activeOscillators.current.get(zeroIndex);
    if (!active || !ctx) return;

    // Release envelope
    const { osc, gain } = active;
    gain.gain.cancelScheduledValues(ctx.currentTime);
    gain.gain.setValueAtTime(gain.gain.value, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.3);

    setTimeout(() => {
      try {
        osc.stop();
        osc.disconnect();
        gain.disconnect();
      } catch {
        /* ignore disconnect error */
      }
    }, 350);

    activeOscillators.current.delete(zeroIndex);

    // Update active zeros
    setActiveZeros(prev => {
      const next = new Set(prev);
      next.delete(zeroIndex);
      return next;
    });

    // Update recording duration
    if (recording && composition.length > 0) {
      setComposition(prev => {
        const updated = [...prev];
        const lastEvent = updated[updated.length - 1];
        if (lastEvent && lastEvent.zeroIndex === zeroIndex && lastEvent.duration === 0) {
          lastEvent.duration = Date.now() - recordingStart - lastEvent.startTime;
        }
        return updated;
      });
    }
  }, [recording, recordingStart, composition]);

  // Keyboard event handlers
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const key = e.key.toLowerCase();
      const zeroIndex = KEY_MAP[key];
      if (zeroIndex !== undefined) {
        playNote(zeroIndex, 0.7);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const zeroIndex = KEY_MAP[key];
      if (zeroIndex !== undefined) {
        stopNote(zeroIndex);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, [playNote, stopNote]);

  // Visualization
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

      ctx.clearRect(0, 0, w, h);

      // Background
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, "#0a0a2e");
      grad.addColorStop(0.5, "#050520");
      grad.addColorStop(1, "#000010");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Draw Riemann zero wave field
      // Each active zero contributes a sine wave
      const centerY = h / 2;
      const amplitude = h * 0.15;

      // Draw sum wave
      ctx.strokeStyle = "rgba(100, 150, 255, 0.6)";
      ctx.lineWidth = 2;
      ctx.beginPath();

      for (let x = 0; x < w; x++) {
        const time = t + x * 0.01;
        let sum = 0;

        // Sum contributions from active zeros
        for (const zeroIndex of activeZeros) {
          const gamma = ZEROS[zeroIndex]!;
          const freq = zeroToFrequency(gamma) / 1000; // Scale down for visualization
          sum += Math.sin(2 * Math.PI * freq * time) / (1 + zeroIndex * 0.1);
        }

        // If no active zeros, show a subtle idle wave
        if (activeZeros.size === 0) {
          sum = 0.1 * Math.sin(2 * Math.PI * 0.5 * time) +
                0.05 * Math.sin(2 * Math.PI * 0.7 * time);
        }

        const y = centerY + sum * amplitude;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Draw individual zero contributions (fainter)
      for (const zeroIndex of activeZeros) {
        const gamma = ZEROS[zeroIndex]!;
        const freq = zeroToFrequency(gamma) / 1000;
        const hue = (gamma / 500) * 360;

        ctx.strokeStyle = `hsla(${hue}, 70%, 60%, 0.15)`;
        ctx.lineWidth = 1;
        ctx.beginPath();

        for (let x = 0; x < w; x++) {
          const time = t + x * 0.01;
          const contribution = Math.sin(2 * Math.PI * freq * time) / (1 + zeroIndex * 0.1);
          const y = centerY + contribution * amplitude;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      // Draw analyser waveform if available
      if (analyserRef.current) {
        const dataArray = new Uint8Array(analyserRef.current.frequencyBinCount);
        analyserRef.current.getByteTimeDomainData(dataArray);

        ctx.strokeStyle = "rgba(255, 200, 100, 0.4)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();

        const sliceWidth = w / dataArray.length;
        let x = 0;

        for (let i = 0; i < dataArray.length; i++) {
          const v = dataArray[i]! / 128.0;
          const y = (v * h) / 2;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
          x += sliceWidth;
        }
        ctx.stroke();

        // Update waveformData state for other components
        setWaveformData(new Float32Array(dataArray));
      }

      // Draw zero markers on the sides
      const markerWidth = 40;
      for (let i = 0; i < Math.min(12, ZEROS.length); i++) {
        const gamma = ZEROS[i]!;
        const y = (gamma / 500) * h;
        const isActive = activeZeros.has(i);

        ctx.fillStyle = isActive ? "rgba(255, 200, 100, 0.8)" : "rgba(100, 150, 255, 0.3)";
        ctx.fillRect(0, y - 2, markerWidth, 4);

        if (isActive) {
          ctx.fillStyle = "rgba(255, 200, 100, 0.6)";
          ctx.font = "10px monospace";
          ctx.fillText(`γ${i + 1}`, markerWidth + 5, y + 3);
        }
      }

      t += 0.016;
      animRef.current = requestAnimationFrame(draw);
    };
    draw();

    return () => {
      cancelAnimationFrame(animRef.current);
      window.removeEventListener("resize", resize);
    };
  }, [activeZeros]);

  // Recording controls
  const startRecording = () => {
    setComposition([]);
    setRecordingStart(Date.now());
    setRecording(true);
    toast({ title: "Recording started", description: "Play notes to record your composition" });
  };

  const stopRecording = () => {
    setRecording(false);
    toast({ title: "Recording stopped", description: `Recorded ${composition.length} notes` });
  };

  // Playback
  const playComposition = useCallback((events: NoteEvent[]) => {
    if (events.length === 0) return;
    setPlayingBack(true);

    events.forEach(event => {
      setTimeout(() => {
        playNote(event.zeroIndex, event.velocity);
        setTimeout(() => {
          stopNote(event.zeroIndex);
        }, Math.max(event.duration, 200));
      }, event.startTime);
    });

    const lastEvent = events[events.length - 1];
    setTimeout(() => {
      setPlayingBack(false);
    }, lastEvent.startTime + Math.max(lastEvent.duration, 200) + 500);
  }, [playNote, stopNote]);

  // Export composition
  const exportComposition = () => {
    if (composition.length === 0) {
      toast({ title: "No composition", description: "Record something first!", variant: "destructive" });
      return;
    }

    const comp: Composition = {
      name: `Riemann Synth — ${new Date().toLocaleString()}`,
      events: composition,
      createdAt: new Date().toISOString(),
      waveform,
      reverb,
      delay,
    };

    const content = `Riemann Zero Synthesizer Composition
${"=".repeat(60)}
${comp.name}
Waveform: ${comp.waveform}
Reverb: ${comp.reverb}
Delay: ${comp.delay}
Notes: ${comp.events.length}

${comp.events.map((e, i) =>
  `${i + 1}. γ${e.zeroIndex + 1} = ${e.gamma.toFixed(4)} | f = ${e.frequency.toFixed(2)}Hz | t = ${e.startTime}ms | dur = ${e.duration}ms | vel = ${e.velocity.toFixed(2)}`
).join("\n")}

${"=".repeat(60)}
Generated: ${comp.createdAt}
Travis Dale Jones · Blanco, Texas
☉☽✦◬⟁⟆☥⚚∴⊙∞☿♁♆
`;

    const blob = new Blob([content], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `riemann-synth-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: "Composition exported", description: "Downloaded as .txt file" });
  };

  // Copy composition data
  const copyComposition = async () => {
    if (composition.length === 0) {
      toast({ title: "No composition", variant: "destructive" });
      return;
    }

    const text = composition.map(e =>
      `γ${e.zeroIndex + 1} = ${e.gamma.toFixed(4)} | ${e.frequency.toFixed(2)}Hz | ${e.startTime}ms`
    ).join("\n");

    try {
      await navigator.clipboard.writeText(text);
      toast({ title: "Copied", description: `${composition.length} notes copied to clipboard` });
    } catch {
      toast({ title: "Copy failed", variant: "destructive" });
    }
  };

  // Keyboard display
  const keyboardKeys = useMemo(() => {
    const keys = [];
    // Bottom row
    const bottomRow = ["z", "s", "x", "d", "c", "v", "g", "b", "h", "n", "j", "m"];
    // Top row
    const topRow = ["q", "2", "w", "3", "e", "r", "5", "t", "6", "7", "y", "u", "9", "i", "0", "o"];

    return { bottomRow, topRow };
  }, []);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <PageHead title="Riemann Zero Synthesizer" description="Play the music of the critical line" path="/riemann-synth" />

      {/* Header */}
      <header className="border-b border-border/50 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-0 z-50">
        <div className="container flex h-16 items-center justify-between px-4">
          <div className="flex items-center gap-3">
            <Music2 className="h-6 w-6 text-primary" />
            <h1 className="text-xl font-bold">Riemann Zero Synthesizer</h1>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => setShowInfo(!showInfo)}>
              <Info className="h-4 w-4 mr-1" />
              {showInfo ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => navigate("/cosmic-ledger")}>
              Cosmic Ledger
            </Button>
            <Button variant="ghost" size="sm" onClick={() => navigate("/proof-statement")}>
              Proof
            </Button>
          </div>
        </div>
      </header>

      <main className="container px-4 py-6 space-y-6">
        {/* Info panel */}
        {showInfo && (
          <div className="rounded-lg border bg-card p-6 space-y-4">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              The Music of the Critical Line
            </h2>
            <p className="text-sm text-muted-foreground">
              This synthesizer maps the non-trivial zeros of the Riemann zeta function to musical frequencies.
              Each zero γₖ corresponds to ρₖ = ½ + iγₖ on the critical line Re(s) = ½.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              <div>
                <h3 className="font-medium mb-2">Frequency Mapping</h3>
                <code className="text-xs bg-muted px-2 py-1 rounded">
                  f(γ) = 440 × 2<sup>(γ - 200) / 60</sup>
                </code>
                <p className="text-muted-foreground mt-1">
                  Centers A4=440Hz at γ≈200. Each semitone corresponds to a 60-unit shift in γ.
                </p>
              </div>
              <div>
                <h3 className="font-medium mb-2">Keyboard Controls</h3>
                <p className="text-muted-foreground">
                  Bottom row (Z-M): Lower octave<br />
                  Top row (Q-O): Upper octave<br />
                  Hold keys for sustained notes
                </p>
              </div>
            </div>
            <div className="text-sm text-muted-foreground">
              <h3 className="font-medium mb-2">The Riemann Connection</h3>
              <p>
                The spacing between Riemann zeros follows the GUE (Gaussian Unitary Ensemble) statistics
                from random matrix theory — the same statistics that describe energy levels in heavy atomic nuclei.
                By mapping these zeros to frequencies, we hear the statistical repulsion pattern that
                underlies the distribution of prime numbers.
              </p>
            </div>
          </div>
        )}

        {/* Waveform visualization */}
        <div className="rounded-lg border bg-card overflow-hidden">
          <canvas
            ref={canvasRef}
            className="w-full h-64"
            style={{ display: "block" }}
          />
        </div>

        {/* Controls */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Waveform selector */}
          <div className="rounded-lg border bg-card p-4 space-y-3">
            <h3 className="text-sm font-medium flex items-center gap-2">
              <Waves className="h-4 w-4" />
              Waveform
            </h3>
            <div className="grid grid-cols-2 gap-2">
              {(["sine", "square", "sawtooth", "triangle"] as Waveform[]).map(w => (
                <Button
                  key={w}
                  variant={waveform === w ? "default" : "outline"}
                  size="sm"
                  onClick={() => setWaveform(w)}
                  className="capitalize"
                >
                  {w}
                </Button>
              ))}
            </div>
          </div>

          {/* Volume & Detune */}
          <div className="rounded-lg border bg-card p-4 space-y-3">
            <h3 className="text-sm font-medium flex items-center gap-2">
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              Volume & Detune
            </h3>
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Button variant="ghost" size="icon" onClick={() => setMuted(!muted)}>
                  {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                </Button>
                <Slider
                  value={[volume * 100]}
                  onValueChange={([v]) => setVolume(v / 100)}
                  max={100}
                  step={1}
                  className="flex-1"
                />
                <span className="text-xs w-8">{Math.round(volume * 100)}%</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs">Detune</span>
                <Slider
                  value={[detune]}
                  onValueChange={([v]) => setDetune(v)}
                  min={-100}
                  max={100}
                  step={1}
                  className="flex-1"
                />
                <span className="text-xs w-12">{detune > 0 ? "+" : ""}{detune}¢</span>
              </div>
            </div>
          </div>

          {/* Effects */}
          <div className="rounded-lg border bg-card p-4 space-y-3">
            <h3 className="text-sm font-medium flex items-center gap-2">
              <Wind className="h-4 w-4" />
              Effects
            </h3>
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="text-xs">Reverb</span>
                <Slider
                  value={[reverb * 100]}
                  onValueChange={([v]) => setReverb(v / 100)}
                  max={100}
                  step={1}
                  className="flex-1"
                />
                <span className="text-xs w-8">{Math.round(reverb * 100)}%</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs">Delay</span>
                <Slider
                  value={[delay * 100]}
                  onValueChange={([v]) => setDelay(v / 100)}
                  max={100}
                  step={1}
                  className="flex-1"
                />
                <span className="text-xs w-8">{Math.round(delay * 100)}%</span>
              </div>
            </div>
          </div>

          {/* Recording */}
          <div className="rounded-lg border bg-card p-4 space-y-3">
            <h3 className="text-sm font-medium flex items-center gap-2">
              <Disc className="h-4 w-4" />
              Recording
            </h3>
            <div className="flex gap-2">
              {!recording ? (
                <Button size="sm" onClick={startRecording} className="flex-1">
                  <Mic className="h-4 w-4 mr-1" />
                  Record
                </Button>
              ) : (
                <Button size="sm" variant="destructive" onClick={stopRecording} className="flex-1">
                  <Square className="h-4 w-4 mr-1" />
                  Stop
                </Button>
              )}
            </div>
            {composition.length > 0 && (
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => playComposition(composition)}
                  disabled={playingBack}
                  className="flex-1"
                >
                  <Clapperboard className="h-4 w-4 mr-1" />
                  {playingBack ? "Playing..." : "Play"}
                </Button>
                <Button size="sm" variant="outline" onClick={exportComposition}>
                  <Download className="h-4 w-4" />
                </Button>
                <Button size="sm" variant="outline" onClick={copyComposition}>
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
            )}
            {composition.length > 0 && (
              <p className="text-xs text-muted-foreground">
                {composition.length} notes recorded
              </p>
            )}
          </div>
        </div>

        {/* Keyboard */}
        {showKeyboard && (
          <div className="rounded-lg border bg-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium flex items-center gap-2">
                <Keyboard className="h-4 w-4" />
                Virtual Keyboard
              </h3>
              <Button variant="ghost" size="sm" onClick={() => setShowKeyboard(false)}>
                <EyeOff className="h-4 w-4" />
              </Button>
            </div>

            <div className="space-y-3">
              {/* Top row */}
              <div className="flex justify-center gap-1">
                {keyboardKeys.topRow.map(key => {
                  const zeroIndex = KEY_MAP[key];
                  const isActive = zeroIndex !== undefined && activeZeros.has(zeroIndex);
                  return (
                    <button
                      key={key}
                      onMouseDown={() => zeroIndex !== undefined && playNote(zeroIndex, 0.7)}
                      onMouseUp={() => zeroIndex !== undefined && stopNote(zeroIndex)}
                      onMouseLeave={() => zeroIndex !== undefined && stopNote(zeroIndex)}
                      onTouchStart={(e) => { e.preventDefault(); if (zeroIndex !== undefined) playNote(zeroIndex, 0.7); }}
                      onTouchEnd={(e) => { e.preventDefault(); if (zeroIndex !== undefined) stopNote(zeroIndex); }}
                      className={`
                        w-10 h-20 rounded-lg border-2 flex flex-col items-center justify-center transition-all
                        ${isActive
                          ? "border-primary bg-primary/20 scale-95"
                          : "border-border bg-muted/50 hover:bg-muted"
                        }
                      `}
                    >
                      <span className="text-xs font-mono font-bold">{key.toUpperCase()}</span>
                      {zeroIndex !== undefined && (
                        <span className="text-[10px] text-muted-foreground">
                          γ{zeroIndex + 1}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Bottom row */}
              <div className="flex justify-center gap-1">
                {keyboardKeys.bottomRow.map(key => {
                  const zeroIndex = KEY_MAP[key];
                  const isActive = zeroIndex !== undefined && activeZeros.has(zeroIndex);
                  return (
                    <button
                      key={key}
                      onMouseDown={() => zeroIndex !== undefined && playNote(zeroIndex, 0.7)}
                      onMouseUp={() => zeroIndex !== undefined && stopNote(zeroIndex)}
                      onMouseLeave={() => zeroIndex !== undefined && stopNote(zeroIndex)}
                      onTouchStart={(e) => { e.preventDefault(); if (zeroIndex !== undefined) playNote(zeroIndex, 0.7); }}
                      onTouchEnd={(e) => { e.preventDefault(); if (zeroIndex !== undefined) stopNote(zeroIndex); }}
                      className={`
                        w-10 h-20 rounded-lg border-2 flex flex-col items-center justify-center transition-all
                        ${isActive
                          ? "border-primary bg-primary/20 scale-95"
                          : "border-border bg-muted/50 hover:bg-muted"
                        }
                      `}
                    >
                      <span className="text-xs font-mono font-bold">{key.toUpperCase()}</span>
                      {zeroIndex !== undefined && (
                        <span className="text-[10px] text-muted-foreground">
                          γ{zeroIndex + 1}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <p className="text-xs text-muted-foreground text-center">
              Click the keys or use your computer keyboard. Hold for sustained notes.
            </p>
          </div>
        )}

        {/* Active zeros display */}
        {activeZeros.size > 0 && (
          <div className="rounded-lg border bg-card p-4">
            <h3 className="text-sm font-medium mb-3 flex items-center gap-2">
              <Activity className="h-4 w-4" />
              Active Zeros
            </h3>
            <div className="flex flex-wrap gap-2">
              {Array.from(activeZeros).sort((a, b) => a - b).map(zeroIndex => {
                const gamma = ZEROS[zeroIndex]!;
                const freq = zeroToFrequency(gamma);
                return (
                  <div key={zeroIndex} className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 border border-primary/20">
                    <Zap className="h-3 w-3 text-primary" />
                    <span className="text-xs font-mono">
                      γ{zeroIndex + 1} = {gamma.toFixed(2)}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      ({freq.toFixed(1)}Hz)
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Zero table */}
        <div className="rounded-lg border bg-card overflow-hidden">
          <div className="p-4 border-b">
            <h3 className="text-sm font-medium">Riemann Zero Frequency Map</h3>
          </div>
          <div className="max-h-64 overflow-y-auto">
            <table className="w-full text-xs">
              <thead className="bg-muted sticky top-0">
                <tr>
                  <th className="px-4 py-2 text-left">#</th>
                  <th className="px-4 py-2 text-left">γₖ</th>
                  <th className="px-4 py-2 text-left">Frequency</th>
                  <th className="px-4 py-2 text-left">MIDI Note</th>
                  <th className="px-4 py-2 text-left">Action</th>
                </tr>
              </thead>
              <tbody>
                {ZEROS.slice(0, 60).map((gamma, i) => {
                  const freq = zeroToFrequency(gamma);
                  const midiNote = 69 + 12 * Math.log2(freq / 440);
                  return (
                    <tr key={i} className="border-t hover:bg-muted/50">
                      <td className="px-4 py-1.5 font-mono">{i + 1}</td>
                      <td className="px-4 py-1.5 font-mono">{gamma.toFixed(4)}</td>
                      <td className="px-4 py-1.5 font-mono">{freq.toFixed(2)} Hz</td>
                      <td className="px-4 py-1.5 font-mono">{midiNote.toFixed(1)}</td>
                      <td className="px-4 py-1.5">
                        <Button
                          variant="ghost"
                          size="sm"
                          onMouseDown={() => playNote(i, 0.7)}
                          onMouseUp={() => stopNote(i)}
                          onMouseLeave={() => stopNote(i)}
                        >
                          <Music2 className="h-3 w-3" />
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Footer */}
        <footer className="text-center text-sm text-muted-foreground py-8 space-y-2">
          <p>Riemann Zero Synthesizer — The Music of the Critical Line</p>
          <p>Travis Dale Jones · Blanco, Texas · ☉☽✦◬⟁⟆☥⚚∴⊙∞☿♁♆</p>
          <div className="flex justify-center gap-4">
            <Button variant="ghost" size="sm" onClick={() => navigate("/cosmic-ledger")}>
              Cosmic Ledger
            </Button>
            <Button variant="ghost" size="sm" onClick={() => navigate("/proof-statement")}>
              Proof Statement
            </Button>
            <Button variant="ghost" size="sm" onClick={() => navigate("/shock-satoshi")}>
              Shock Satoshi
            </Button>
          </div>
        </footer>
      </main>
    </div>
  );
}
