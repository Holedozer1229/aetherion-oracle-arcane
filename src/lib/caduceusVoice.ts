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
  const h = clamp01(state.harmony ?? 0.5);
  const s = clamp01(state.spongeHarmonic ?? 0.5);
  const v = state.vitality ? VITALITY_PITCH[state.vitality.toUpperCase()] ?? 1 : 1;
  // Pitch: glides 0.7..1.25 with harmony, multiplied by vitality character.
  const pitch = clamp(0.7 + h * 0.55, 0.5, 2) * clamp(v, 0.6, 1.5);
  // Rate: low harmony -> slower; sponge controls slight jitter.
  const rate = clamp(0.82 + h * 0.4 + (s - 0.5) * 0.1, 0.7, 1.3);
  return { pitch, rate };
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const clamp01 = (n: number) => clamp(n, 0, 1);

let warmed = false;
function warmVoices() {
  if (warmed || typeof window === "undefined" || !window.speechSynthesis) return;
  warmed = true;
  window.speechSynthesis.getVoices();
  window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices();
}

export function isSpeechSupported() {
  return typeof window !== "undefined" && !!window.speechSynthesis;
}

export function isSttSupported() {
  return typeof window !== "undefined" &&
    !!((window as unknown as Record<string, unknown>).SpeechRecognition ||
       (window as unknown as Record<string, unknown>).webkitSpeechRecognition);
}

/** Speak text in clauses, with resonance-modulated cadence between them. */
export function speakResonant(text: string, state: ResonanceState): Promise<void> {
  return new Promise((resolve) => {
    if (!isSpeechSupported()) { resolve(); return; }
    warmVoices();
    const synth = window.speechSynthesis;
    synth.cancel();
    const voice = pickVoice();
    const { pitch, rate } = resonanceToParams(state);

    // Strip markdown for cleaner speech.
    const cleaned = text
      .replace(/```[\s\S]*?```/g, " code block ")
      .replace(/`([^`]+)`/g, "$1")
      .replace(/[*_#>~]/g, "")
      .replace(/\[(.*?)\]\(.*?\)/g, "$1")
      .replace(/\s+/g, " ")
      .trim();

    // Break on sentence boundaries — each clause gets its own utterance so
    // the harmony pitch can subtly drift across the response.
    const clauses = cleaned.match(/[^.!?]+[.!?]+|[^.!?]+$/g) ?? [cleaned];
    let i = 0;
    const speakNext = () => {
      if (i >= clauses.length) { resolve(); return; }
      const u = new SpeechSynthesisUtterance(clauses[i].trim());
      if (voice) u.voice = voice;
      const drift = (Math.sin(i * 0.7) * 0.06) + ((state.spongeHarmonic ?? 0.5) - 0.5) * 0.12;
      u.pitch = clamp(pitch + drift, 0.5, 2);
      u.rate = rate;
      u.volume = 1;
      u.onend = () => { i++; speakNext(); };
      u.onerror = () => { i++; speakNext(); };
      synth.speak(u);
    };
    speakNext();
  });
}

export function stopSpeaking() {
  if (isSpeechSupported()) window.speechSynthesis.cancel();
}
