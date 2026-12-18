/**
 * Caduceus Phonon Voice — a novel in-browser TTS layer for Aetherion.
 *
 * Wraps the SpeechSynthesis API but modulates pitch, rate, and inter-clause
 * pacing using the live caduceus engine state (harmony + sponge harmonic).
 * That is the "phonetic resonance" channel — higher harmony = clearer,
 * brighter cadence; low harmony = slower, deeper, more brooding.
 *
 * Also exposes a small STT helper around webkitSpeechRecognition for symmetry.
 */

export interface ResonanceState {
  harmony?: number | null;        // 0..1
  spongeHarmonic?: number | null; // 0..1
  vitality?: string | null;
}

export interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

export interface SpeechRecognitionResultLike extends ArrayLike<SpeechRecognitionAlternativeLike> {
  isFinal: boolean;
}

export interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

export interface SpeechRecognitionErrorEventLike {
  error?: string;
}

export interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;
type SpeechRecognitionGlobal = {
  SpeechRecognition?: SpeechRecognitionConstructor;
  webkitSpeechRecognition?: SpeechRecognitionConstructor;
};

const VITALITY_PITCH: Record<string, number> = {
  ASCEND: 1.15,
  RADIANT: 1.1,
  FLAME: 1.05,
  VOID: 0.85,
  SHADOW: 0.8,
  ABYSS: 0.75,
};

function pickVoice(): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !window.speechSynthesis) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;
  // Prefer deep, premium English voices when present.
  const preferred = [
    "Google UK English Male",
    "Microsoft Guy Online",
    "Daniel",
    "Arthur",
    "Alex",
    "Google US English",
  ];
  for (const name of preferred) {
    const v = voices.find((v) => v.name === name);
    if (v) return v;
  }
  return voices.find((v) => v.lang?.startsWith("en")) ?? voices[0];
}

function resonanceToParams(state: ResonanceState) {
  const h = clamp01(finiteOr(state.harmony, 0.5));
  const s = clamp01(finiteOr(state.spongeHarmonic, 0.5));
  const v = state.vitality ? VITALITY_PITCH[state.vitality.toUpperCase()] ?? 1 : 1;
  // Pitch: glides 0.7..1.25 with harmony, multiplied by vitality character.
  const pitch = clamp(0.7 + h * 0.55, 0.5, 2) * clamp(v, 0.6, 1.5);
  // Rate: low harmony -> slower; sponge controls slight jitter.
  const rate = clamp(0.82 + h * 0.4 + (s - 0.5) * 0.1, 0.7, 1.3);
  // Low harmony leaves more room between thoughts; the sponge harmonic
  // gently opens or closes that breath.
  const clausePauseMs = Math.round(clamp(80 + (1 - h) * 180 + (0.5 - s) * 70, 45, 320));
  return { pitch, rate, sponge: s, clausePauseMs };
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const finiteOr = (n: number | null | undefined, fallback: number) =>
  typeof n === "number" && Number.isFinite(n) ? n : fallback;
const clamp01 = (n: number) => clamp(finiteOr(n, 0.5), 0, 1);

let voicesReady: Promise<void> | null = null;
function warmVoices(): Promise<void> {
  if (typeof window === "undefined" || !window.speechSynthesis) return Promise.resolve();
  const synth = window.speechSynthesis;
  if (synth.getVoices().length) return Promise.resolve();
  if (voicesReady) return voicesReady;

  voicesReady = new Promise((resolve) => {
    let timeout = 0;
    const finish = () => {
      synth.removeEventListener("voiceschanged", finish);
      window.clearTimeout(timeout);
      synth.getVoices();
      resolve();
    };
    synth.addEventListener("voiceschanged", finish, { once: true });
    // Some browsers never emit voiceschanged. Their default voice still works.
    timeout = window.setTimeout(finish, 250);
  });
  return voicesReady;
}

export function isSpeechSupported() {
  return typeof window !== "undefined" && !!window.speechSynthesis &&
    typeof SpeechSynthesisUtterance !== "undefined";
}

function speechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const recognitionWindow = window as unknown as SpeechRecognitionGlobal;
  return recognitionWindow.SpeechRecognition ?? recognitionWindow.webkitSpeechRecognition ?? null;
}

export function isSttSupported(): boolean {
  return speechRecognitionConstructor() !== null;
}

/** Create the native or WebKit-prefixed recognizer when this browser supports STT. */
export function createSpeechRecognition(): SpeechRecognitionLike | null {
  const Constructor = speechRecognitionConstructor();
  return Constructor ? new Constructor() : null;
}

/** Speak text in clauses, with resonance-modulated cadence between them. */
export function speakResonant(text: string, state: ResonanceState): Promise<void> {
  return new Promise((resolve) => {
    stopSpeaking();
    if (!isSpeechSupported()) { resolve(); return; }
    const synth = window.speechSynthesis;

    // Strip markdown for cleaner speech.
    const cleaned = text
      .replace(/```[\s\S]*?```/g, " code block ")
      .replace(/`([^`]+)`/g, "$1")
      .replace(/[*_#>~]/g, "")
      .replace(/\[(.*?)\]\(.*?\)/g, "$1")
      .replace(/\s+/g, " ")
      .trim();
    if (!cleaned) { resolve(); return; }

    // Break on sentence boundaries — each clause gets its own utterance so
    // pitch drifts and resonance controls the breath between clauses.
    const clauses = cleaned.match(/[^.!?]+[.!?]+|[^.!?]+$/g) ?? [];
    if (!clauses.length) { resolve(); return; }

    const run: ActiveSpeechRun = { resolve, timer: null, finished: false };
    activeSpeechRun = run;
    let i = 0;
    const finish = () => finishSpeechRun(run);
    const speakNext = () => {
      if (run.finished || activeSpeechRun !== run) return;
      if (i >= clauses.length) { finish(); return; }

      try {
        const voice = pickVoice();
        const { pitch, rate, sponge, clausePauseMs } = resonanceToParams(state);
        const u = new SpeechSynthesisUtterance(clauses[i].trim());
        if (voice) u.voice = voice;
        const drift = (Math.sin(i * 0.7) * 0.06) + (sponge - 0.5) * 0.12;
        u.pitch = clamp(pitch + drift, 0.5, 2);
        u.rate = rate;
        u.volume = 1;
        let advanced = false;
        const advance = () => {
          if (advanced || run.finished || activeSpeechRun !== run) return;
          advanced = true;
          i++;
          if (i >= clauses.length) { finish(); return; }
          run.timer = window.setTimeout(() => {
            run.timer = null;
            speakNext();
          }, clausePauseMs);
        };
        u.onend = advance;
        u.onerror = advance;
        try {
          synth.speak(u);
        } catch {
          advance();
        }
      } catch {
        finish();
      }
    };

    void warmVoices().then(speakNext, speakNext);
  });
}

interface ActiveSpeechRun {
  resolve: () => void;
  timer: number | null;
  finished: boolean;
}

let activeSpeechRun: ActiveSpeechRun | null = null;

function finishSpeechRun(run: ActiveSpeechRun) {
  if (run.finished) return;
  run.finished = true;
  if (run.timer !== null && typeof window !== "undefined") {
    window.clearTimeout(run.timer);
    run.timer = null;
  }
  if (activeSpeechRun === run) activeSpeechRun = null;
  run.resolve();
}

export function stopSpeaking() {
  if (activeSpeechRun) finishSpeechRun(activeSpeechRun);
  if (typeof window !== "undefined" && window.speechSynthesis) {
    window.speechSynthesis.cancel();
  }
}
