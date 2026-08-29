/**
 * Excalibur-EXS ($EXS) — Tetra-PoW / Proof-of-Forge chain.
 * Merged into the Aetherion lattice hosted at www.excaliburcrypto.com.
 * Upstream: https://github.com/Holedozer1229/Excalibur-EXS
 */

export const EXS_TICK = "EXS";
export const EXS_NAME = "Excalibur-EXS";
export const EXS_CHAIN = "EXS Tetra-PoW";
export const EXS_PROTOCOL = "Proof-of-Forge";
export const EXS_CONSENSUS = "Tetra-PoW";
export const EXS_SUPPLY = "21,000,000";
export const EXS_FORGE_REWARD = 50;
export const EXS_MAX_FORGES = 210_000;
export const EXS_PBKDF2_ITERS = 600_000;
export const EXS_REPO = "https://github.com/Holedozer1229/Excalibur-EXS";
export const EXS_SITE = "https://www.excaliburcrypto.com";

/** Canonical 13-word prophecy axiom (public protocol constant). */
export const EXS_AXIOM =
  "sword legend pull magic kingdom artist stone destroy forget fire steel honey question";

export const EXS_PIPELINE = [
  "Prophecy axiom",
  "Tetra-PoW",
  "PBKDF2 (HPP-1)",
  "Zetahash",
  "Taproot P2TR vault",
] as const;

export const EXS_ALLOCATION = [
  { label: "Proof-of-Forge rewards", pct: 50, amount: "10,500,000" },
  { label: "Development fund", pct: 15, amount: "3,150,000" },
  { label: "Treasury (DAO)", pct: 10, amount: "2,100,000" },
  { label: "Community fund", pct: 10, amount: "2,100,000" },
  { label: "Founder allocation", pct: 10, amount: "2,100,000" },
  { label: "Liquidity", pct: 5, amount: "1,050,000" },
] as const;

export const EXS_STATUS = "Mainnet merge · lattice host";
