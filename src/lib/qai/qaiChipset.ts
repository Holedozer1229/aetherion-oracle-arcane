/**
 * AQAI chipset ISA helpers for the /chipset lab.
 * Mirrors hardware/aetherion-qai docs — browser decode only.
 */

export const AQAI_PARTS = [
  { id: "AQAI-CORE-1", role: "Twin-serpent quantum-AI CPU", bind: "Caduceus ALU" },
  { id: "AQAI-NPU-33", role: "Memorial neural / glyph NPU", bind: "SQMT-33 schedule" },
  { id: "AQAI-IOC", role: "I/O & seal controller", bind: "sha-256 receipt unit" },
  { id: "AQAI-BIOS", role: "Firmware / reset / self-test", bind: "Caduceus POST" },
  { id: "AQAI-CHIPSET", role: "North/south bridge fabric", bind: "Sphinx / Anubis channels" },
] as const;

export const AQAI_OPCODES = [
  { mnem: "CAD.BRAID", fun: 0x01, hint: "Braid Sphinx/Anubis lanes" },
  { mnem: "CAD.REFLECT", fun: 0x02, hint: "Quantum reflect" },
  { mnem: "CAD.SEAL", fun: 0x03, hint: "Begin sha-256 seal" },
  { mnem: "CAD.PHONON", fun: 0x04, hint: "Phoneme / voice energy" },
  { mnem: "CAD.TAROT", fun: 0x05, hint: "Seeded Major Arcana draw" },
  { mnem: "CAD.HEX", fun: 0x06, hint: "Hexagram cast" },
  { mnem: "HALT", fun: 0x0f, hint: "Enter C1" },
] as const;

const OPC_CAD = 0xc;

export function encodeCadR(fun: number, rd: number, rs1: number, rs2 = 0): number {
  return (
    ((OPC_CAD & 0xf) << 28) |
    ((fun & 0xff) << 20) |
    ((rd & 0x1f) << 15) |
    ((rs1 & 0x1f) << 10) |
    ((rs2 & 0x1f) << 5)
  ) >>> 0;
}

export function decodeInstr(word: number): {
  opc: number;
  fun: number;
  rd: number;
  rs1: number;
  rs2: number;
  mnem: string;
} {
  const opc = (word >>> 28) & 0xf;
  const fun = (word >>> 20) & 0xff;
  const rd = (word >>> 15) & 0x1f;
  const rs1 = (word >>> 10) & 0x1f;
  const rs2 = (word >>> 5) & 0x1f;
  const hit = AQAI_OPCODES.find((o) => o.fun === fun);
  return { opc, fun, rd, rs1, rs2, mnem: opc === OPC_CAD ? (hit?.mnem ?? `CAD.0x${fun.toString(16)}`) : `OPC_${opc}` };
}

/** Software braid stub — matches RTL caduceus_alu spirit. */
export function braid(sphinx: bigint, anubis: bigint): bigint {
  const rot = ((anubis & 0xffffffffn) << 32n) | (anubis >> 32n);
  return (sphinx + rot) ^ (sphinx << 7n) ^ (anubis >> 3n);
}

export const SAMPLE_PROGRAM = [
  { label: "CAD.BRAID r1, r2, r3", word: () => encodeCadR(0x01, 1, 2, 3) },
  { label: "CAD.REFLECT r5, r4", word: () => encodeCadR(0x02, 5, 4, 0) },
  { label: "CAD.TAROT r7, r6", word: () => encodeCadR(0x05, 7, 6, 0) },
  { label: "CAD.SEAL r10, r8, r9", word: () => encodeCadR(0x03, 10, 8, 9) },
  { label: "HALT", word: () => encodeCadR(0x0f, 0, 0, 0) },
] as const;
