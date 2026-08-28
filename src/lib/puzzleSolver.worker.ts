// Web worker: 16-bit Feistel brute-force with period-8 SHA-256 subkeys.
/// <reference lib="webworker" />
import {
  chunksEqual,
  derivePeriod8,
  feistel16rounds,
  parseTargetChunks,
  scoreMatch,
  seedInt32ToBytes,
  statesToChunks,
  statesToHex,
} from "./puzzleSolverCore";

type StartMsg = {
  type: "start";
  targetHex: string;
  block: number;
  seedStart: number;
  seedEnd: number;
  knownSeeds?: string[];
};

type ProgressMsg = { type: "progress"; tested: number; total: number; bestScore: number; bestSeed: string | null };
type MatchMsg = { type: "match"; seed: string; output: string; block: number };
type DoneMsg = { type: "done"; tested: number; bestScore: number; bestSeed: string | null; bestOutput: string | null };
type LogMsg = { type: "log"; text: string };
export type WorkerOut = ProgressMsg | MatchMsg | DoneMsg | LogMsg;

const ctx = self as unknown as DedicatedWorkerGlobalScope;
const post = (m: WorkerOut) => ctx.postMessage(m);

ctx.addEventListener("message", (ev: MessageEvent<StartMsg>) => {
  const msg = ev.data;
  if (msg.type !== "start") return;

  const target = parseTargetChunks(msg.targetHex);
  const block = msg.block & 0xffff;

  let bestScore = -Infinity;
  let bestSeed: string | null = null;
  let bestOutput: string | null = null;

  const enc = new TextEncoder();
  const known = msg.knownSeeds ?? [];
  post({ type: "log", text: `Phase 1: testing ${known.length} known seeds` });
  for (const s of known) {
    const sk = derivePeriod8(enc.encode(s));
    const states = feistel16rounds(block, sk);
    const chunks = statesToChunks(states);
    if (chunksEqual(chunks, target)) {
      post({ type: "match", seed: `ascii:${s}`, output: statesToHex(states), block });
    }
    const sc = scoreMatch(chunks, target);
    if (sc > bestScore) {
      bestScore = sc;
      bestSeed = `ascii:${s}`;
      bestOutput = statesToHex(states);
    }
  }
  post({ type: "log", text: `Phase 1 best: ${bestSeed} score=${bestScore.toFixed(1)}` });

  const total = Math.max(0, msg.seedEnd - msg.seedStart);
  let tested = 0;
  let lastReport = performance.now();
  post({ type: "log", text: `Phase 2: brute-forcing seeds ${msg.seedStart.toLocaleString()} → ${msg.seedEnd.toLocaleString()}` });

  for (let n = msg.seedStart; n < msg.seedEnd; n++) {
    const sk = derivePeriod8(seedInt32ToBytes(n));
    const states = feistel16rounds(block, sk);
    const chunks = statesToChunks(states);
    if (chunksEqual(chunks, target)) {
      post({ type: "match", seed: `u32:${n} (0x${n.toString(16)})`, output: statesToHex(states), block });
    }
    const sc = scoreMatch(chunks, target);
    if (sc > bestScore) {
      bestScore = sc;
      bestSeed = `u32:${n}`;
      bestOutput = statesToHex(states);
    }
    tested++;
    const now = performance.now();
    if (now - lastReport > 250) {
      post({ type: "progress", tested, total, bestScore, bestSeed });
      lastReport = now;
    }
  }

  post({ type: "progress", tested, total, bestScore, bestSeed });
  post({ type: "done", tested, bestScore, bestSeed, bestOutput });
});

export {};
