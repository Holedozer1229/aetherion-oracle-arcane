// Client-side voice helpers for /chat.
// - `useVoiceRecorder`: capture mic via Web Audio, encode a complete 16 kHz
//   mono WAV blob, and expose start/stop/status.
// - `streamSpeech`: request PCM audio from voice-speak, decode SSE deltas,
//   and schedule chunks on an AudioContext for progressive playback.

import { useCallback, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

// ─── WAV encoder ─────────────────────────────────────────────────────────
function downsampleTo16k(input: Float32Array, srcRate: number): Float32Array {
  if (srcRate === 16000) return input;
  const ratio = srcRate / 16000;
  const outLen = Math.floor(input.length / ratio);
  const out = new Float32Array(outLen);
  for (let i = 0; i < outLen; i++) {
    const idx = i * ratio;
    const lo = Math.floor(idx);
    const hi = Math.min(lo + 1, input.length - 1);
    const t = idx - lo;
    out[i] = input[lo] * (1 - t) + input[hi] * t;
  }
  return out;
}

function encodeWav(chunks: Float32Array[], srcRate: number): Blob {
  const total = chunks.reduce((n, c) => n + c.length, 0);
  const flat = new Float32Array(total);
  let off = 0;
  for (const c of chunks) { flat.set(c, off); off += c.length; }
  const pcm = downsampleTo16k(flat, srcRate);
  const buf = new ArrayBuffer(44 + pcm.length * 2);
  const view = new DataView(buf);
  const writeStr = (o: number, s: string) => { for (let i = 0; i < s.length; i++) view.setUint8(o + i, s.charCodeAt(i)); };
  writeStr(0, "RIFF");
  view.setUint32(4, 36 + pcm.length * 2, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);      // PCM
  view.setUint16(22, 1, true);      // mono
  view.setUint32(24, 16000, true);  // 16 kHz
  view.setUint32(28, 16000 * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, pcm.length * 2, true);
  let pos = 44;
  for (let i = 0; i < pcm.length; i++, pos += 2) {
    const s = Math.max(-1, Math.min(1, pcm[i]));
    view.setInt16(pos, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Blob([buf], { type: "audio/wav" });
}

// ─── Recorder hook ───────────────────────────────────────────────────────
export type RecorderStatus = "idle" | "recording" | "processing" | "error";

export function useVoiceRecorder() {
  const [status, setStatus] = useState<RecorderStatus>("idle");
  const [level, setLevel] = useState(0);
  const [levels, setLevels] = useState<number[]>([]);
  const [elapsedMs, setElapsedMs] = useState(0);
  const stateRef = useRef<{
    ctx: AudioContext;
    stream: MediaStream;
    node: ScriptProcessorNode;
    source: MediaStreamAudioSourceNode;
    chunks: Float32Array[];
    srcRate: number;
    startedAt: number;
    tickId: number | null;
    history: number[];
    currentPeak: number;
  } | null>(null);

  const HISTORY_MAX = 80; // ~8s of bars at 100ms cadence

  const start = useCallback(async (deviceId?: string) => {
    if (stateRef.current) return;
    try {
      const constraints: MediaStreamConstraints = {
        audio: deviceId ? { deviceId: { exact: deviceId } } : true,
      };
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      const ctx = new AudioContext();
      if (ctx.state === "suspended") await ctx.resume().catch(() => {});
      const source = ctx.createMediaStreamSource(stream);
      const node = ctx.createScriptProcessor(4096, 1, 1);
      const chunks: Float32Array[] = [];
      const history: number[] = [];
      const s = {
        ctx, stream, node, source, chunks,
        srcRate: ctx.sampleRate,
        startedAt: performance.now(),
        tickId: null as number | null,
        history,
        currentPeak: 0,
      };
      node.onaudioprocess = (e) => {
        const ch = e.inputBuffer.getChannelData(0);
        chunks.push(new Float32Array(ch));
        let peak = 0;
        for (let i = 0; i < ch.length; i += 32) peak = Math.max(peak, Math.abs(ch[i]));
        s.currentPeak = Math.max(s.currentPeak, peak);
      };
      source.connect(node);
      node.connect(ctx.destination);
      stateRef.current = s;
      setStatus("recording");
      setLevel(0);
      setLevels([]);
      setElapsedMs(0);
      // Sample the peak on a fixed cadence so the waveform reads as a proper
      // timeline instead of jittering with audio-buffer size.
      s.tickId = window.setInterval(() => {
        const cur = stateRef.current;
        if (!cur) return;
        const p = cur.currentPeak;
        cur.currentPeak = 0;
        cur.history.push(p);
        if (cur.history.length > HISTORY_MAX) cur.history.splice(0, cur.history.length - HISTORY_MAX);
        setLevel(p);
        setLevels(cur.history.slice());
        setElapsedMs(performance.now() - cur.startedAt);
      }, 100);
    } catch (e) {
      console.error("mic denied", e);
      setStatus("error");
      throw e;
    }
  }, []);

  const teardown = useCallback(async () => {
    const s = stateRef.current;
    if (!s) return null;
    if (s.tickId !== null) window.clearInterval(s.tickId);
    s.stream.getTracks().forEach((t) => t.stop());
    s.node.disconnect();
    s.source.disconnect();
    const blob = encodeWav(s.chunks, s.srcRate);
    await s.ctx.close().catch(() => {});
    stateRef.current = null;
    return blob;
  }, []);

  const stop = useCallback(async (): Promise<Blob | null> => {
    if (!stateRef.current) return null;
    setStatus("processing");
    try {
      const blob = await teardown();
      setLevel(0);
      setLevels([]);
      setElapsedMs(0);
      setStatus("idle");
      if (!blob || blob.size < 2048) return null;
      return blob;
    } catch (e) {
      console.error("stop failed", e);
      setStatus("error");
      return null;
    }
  }, [teardown]);

  const cancel = useCallback(async () => {
    if (!stateRef.current) return;
    await teardown();
    setLevel(0);
    setLevels([]);
    setElapsedMs(0);
    setStatus("idle");
  }, [teardown]);

  return { status, level, levels, elapsedMs, start, stop, cancel };
}

// ─── Transcribe (SSE) ────────────────────────────────────────────────────
export async function transcribeWav(wav: Blob, onDelta?: (partial: string) => void): Promise<string> {
  const { data: sess } = await supabase.auth.getSession();
  const jwt = sess.session?.access_token;
  if (!jwt) throw new Error("Sign in required for voice input.");
  const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/voice-transcribe`;
  const form = new FormData();
  form.append("file", wav, "recording.wav");
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${jwt}`,
      apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
    },
    body: form,
  });
  if (!res.ok || !res.body) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Transcription failed (${res.status}) ${detail.slice(0, 200)}`);
  }
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buf = "";
  let full = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += value ?? "";
    let idx;
    while ((idx = buf.indexOf("\n")) !== -1) {
      const line = buf.slice(0, idx).trim();
      buf = buf.slice(idx + 1);
      if (!line.startsWith("data:")) continue;
      const payload = line.slice(5).trim();
      if (!payload || payload === "[DONE]") continue;
      try {
        const obj = JSON.parse(payload);
        if (obj.type === "transcript.text.delta" && typeof obj.delta === "string") {
          full += obj.delta;
          onDelta?.(full);
        } else if (obj.type === "transcript.text.done" && typeof obj.text === "string") {
          full = obj.text;
        }
      } catch { /* skip malformed */ }
    }
  }
  return full.trim();
}

// ─── Streaming TTS playback ──────────────────────────────────────────────
export interface SpeechHandle {
  stop: () => void;
  done: Promise<void>;
}

export async function streamSpeech(text: string, opts?: { voice?: string }): Promise<SpeechHandle> {
  const { data: sess } = await supabase.auth.getSession();
  const jwt = sess.session?.access_token;
  if (!jwt) throw new Error("Sign in required for voice playback.");
  const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/voice-speak`;

  const ctx = new AudioContext({ sampleRate: 24000 });
  if (ctx.state === "suspended") await ctx.resume().catch(() => {});
  let playhead = 0;
  let pending = new Uint8Array(0);
  const sources: AudioBufferSourceNode[] = [];
  let stopped = false;

  const playChunk = (incoming: Uint8Array) => {
    const bytes = new Uint8Array(pending.length + incoming.length);
    bytes.set(pending);
    bytes.set(incoming, pending.length);
    const usable = bytes.length - (bytes.length % 2);
    pending = bytes.slice(usable);
    if (usable === 0) return;
    const samples = new Int16Array(bytes.buffer.slice(0, usable));
    const floats = Float32Array.from(samples, (s) => s / 32768);
    const buffer = ctx.createBuffer(1, floats.length, 24000);
    buffer.copyToChannel(floats, 0);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(ctx.destination);
    if (playhead === 0) playhead = ctx.currentTime + 0.05;
    else playhead = Math.max(playhead, ctx.currentTime);
    src.start(playhead);
    playhead += buffer.duration;
    sources.push(src);
  };

  const controller = new AbortController();
  const done = (async () => {
    const res = await fetch(url, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${jwt}`,
        apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
      },
      body: JSON.stringify({ text, voice: opts?.voice }),
    });
    if (!res.ok || !res.body) {
      const detail = await res.text().catch(() => "");
      throw new Error(`TTS failed (${res.status}) ${detail.slice(0, 200)}`);
    }
    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
    let buf = "";
    while (!stopped) {
      const { value, done: rd } = await reader.read();
      if (rd) break;
      buf += value ?? "";
      let idx;
      while ((idx = buf.indexOf("\n")) !== -1) {
        const line = buf.slice(0, idx).trim();
        buf = buf.slice(idx + 1);
        if (!line.startsWith("data:")) continue;
        const payload = line.slice(5).trim();
        if (!payload || payload === "[DONE]") continue;
        try {
          const obj = JSON.parse(payload);
          if (obj.type === "speech.audio.delta" && typeof obj.audio === "string") {
            const bin = atob(obj.audio);
            const bytes = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
            playChunk(bytes);
          }
        } catch { /* skip */ }
      }
    }
    // let scheduled audio finish
    const wait = Math.max(0, (playhead - ctx.currentTime) * 1000);
    await new Promise((r) => setTimeout(r, wait + 50));
    await ctx.close().catch(() => {});
  })();

  return {
    stop: () => {
      stopped = true;
      controller.abort();
      for (const s of sources) { try { s.stop(); } catch { /* noop */ } }
      ctx.close().catch(() => {});
    },
    done,
  };
}
