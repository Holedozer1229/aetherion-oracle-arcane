/**
 * Mining scale — multi-worker xmrig config, CPU affinity, horizontal scale plan.
 */

import { cpus } from "node:os";
import type { QuantumLanePriority } from "./quantumMoneroBoost";
import { allocateThreadsByGroverWeights } from "./quantumMoneroBoost";

export type RxProfile = {
  intensity: number;
  threads: number;
  affinity: number;
};

export type HorizontalScalePlan = {
  workers: number;
  threadsPerWorker: number;
  totalThreads: number;
  cpuCores: number;
  reserveCores: number;
  deployment: "single-vm" | "multi-vm" | "docker-compose";
  note: string;
};

/** Detect optimal thread budget — reserve cores for OS/daemon when MINING_RESERVE_CORES set. */
export function detectOptimalThreadBudget(): number {
  const env = process.env.XMRIG_THREADS;
  if (env) {
    const n = Number(env);
    if (Number.isFinite(n) && n > 0) return Math.floor(n);
  }
  const total = Math.max(1, cpus().length);
  const reserve = Number(process.env.MINING_RESERVE_CORES || 0);
  return Math.max(1, total - Math.floor(reserve));
}

/** Build xmrig rx profiles with explicit CPU affinity across all allocated threads. */
export function buildScaledRxProfiles(
  priorities: QuantumLanePriority[],
  totalThreads?: number,
): RxProfile[] {
  const budget = totalThreads ?? detectOptimalThreadBudget();
  const allocated = allocateThreadsByGroverWeights(priorities, budget);
  const active = allocated.filter((p) => p.threadHint > 0).sort((a, b) => b.weight - a.weight);

  if (active.length === 0) {
    return spreadAffinityEvenly(budget);
  }

  const profiles: RxProfile[] = [];
  let coreIdx = 0;
  const coreCount = cpus().length;

  for (const lane of active) {
    const threads = lane.threadHint;
    if (threads <= 0) continue;

    if (threads === 1) {
      profiles.push({
        intensity: 1,
        threads: 1,
        affinity: coreIdx % coreCount,
      });
      coreIdx += 1;
    } else {
      for (let t = 0; t < threads; t++) {
        profiles.push({
          intensity: 1,
          threads: 1,
          affinity: coreIdx % coreCount,
        });
        coreIdx += 1;
      }
    }
  }

  const assigned = profiles.reduce((s, p) => s + p.threads, 0);
  if (assigned < budget) {
    profiles.push({
      intensity: 1,
      threads: budget - assigned,
      affinity: -1,
    });
  }

  return profiles;
}

/** Even spread when no lane priorities — one profile per core. */
function spreadAffinityEvenly(budget: number): RxProfile[] {
  const coreCount = cpus().length;
  if (budget <= coreCount) {
    return Array.from({ length: budget }, (_, i) => ({
      intensity: 1,
      threads: 1,
      affinity: i,
    }));
  }
  return [{ intensity: 1, threads: budget, affinity: -1 }];
}

/** Horizontal scale plan for docker-compose / multi-VM deployment. */
export function buildHorizontalScalePlan(input?: {
  cpuCores?: number;
  workerCount?: number;
  reserveCores?: number;
}): HorizontalScalePlan {
  const cpuCores = input?.cpuCores ?? cpus().length;
  const reserve = input?.reserveCores ?? Number(process.env.MINING_RESERVE_CORES || 0);
  const envWorkers = Number(process.env.MINING_WORKER_COUNT || 0);
  const workers = input?.workerCount ?? (envWorkers > 0 ? envWorkers : 1);
  const threadsPerWorker = Math.max(1, Math.floor((cpuCores - reserve) / workers));

  return {
    workers,
    threadsPerWorker,
    totalThreads: threadsPerWorker * workers,
    cpuCores,
    reserveCores: reserve,
    deployment: workers > 1 ? "docker-compose" : "single-vm",
    note:
      workers > 1
        ? `${workers} xmrig workers × ${threadsPerWorker} threads = ${threadsPerWorker * workers} total RandomX threads`
        : `Single VM: ${threadsPerWorker} threads on ${cpuCores} cores (${reserve} reserved)`,
  };
}

/** Worker-specific xmrig pass suffix for pool dashboard identification. */
export function workerPassSuffix(input: {
  merkabaSeal: string;
  groverTipHash: string;
  extradimensionalSeal: string;
  workerIndex?: number;
}): string {
  const idx = input.workerIndex ?? 0;
  const base = `quantum=${input.merkabaSeal.slice(0, 16)};grover=${input.groverTipHash.slice(0, 8)};extradim=${input.extradimensionalSeal.slice(0, 8)};mask=orchestration-only`;
  return idx > 0 ? `${base};worker=${idx}` : base;
}
