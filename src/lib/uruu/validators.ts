import { uruuStep, MASK6 } from "./step";

export type ValidatorRow = {
  index: number;
  address: string;
  bond: number;
  status: "active" | "jailed" | "exiting";
  uptime: number;
  proposed: number;
  lastHeight: number;
};

/** Deterministic 32-bit PRNG so demo data is stable across reloads. */
function mulberry(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export function demoValidators(seed = 21842, count = 47): ValidatorRow[] {
  const rand = mulberry(seed);
  const rows: ValidatorRow[] = [];
  for (let i = 0; i < count; i++) {
    let addr = "0x";
    for (let j = 0; j < 40; j++) addr += Math.floor(rand() * 16).toString(16);
    const roll = rand();
    const status: ValidatorRow["status"] = roll > 0.94 ? "jailed" : roll > 0.88 ? "exiting" : "active";
    rows.push({
      index: i,
      address: addr,
      bond: 32000 + Math.floor(rand() * 96) * 1000,
      status,
      uptime: status === "active" ? 96 + rand() * 4 : 40 + rand() * 45,
      proposed: status === "active" ? 700 + Math.floor(rand() * 200) : Math.floor(rand() * 120),
      lastHeight: 4_210_000 - Math.floor(rand() * 900),
    });
  }
  return rows;
}

/** Which of the 47 rotation slots is lit for a given block height. */
export function rotationSlot(height: number, slots = 47): number {
  return uruuStep(height & MASK6, (height >> 6) & MASK6) % slots;
}
