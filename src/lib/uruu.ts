// Canonical, presentational facts for the URUU token on zkSync Era.
// Verified live on the zkSync Era block explorer as a token named "URUU".
// Token is live. Wrap, bonding curve, and any relayer are not.

export const URUU_TICK = "URUU";
export const URUU_NAME = "URUU";
export const URUU_ADDRESS = "0x5B6C9d85465Cc6FFe84039183872239657D90208";
export const URUU_CHAIN = "zkSync Era";
export const URUU_CHAIN_ID = 324;
export const URUU_STATUS = "Live";
export const URUU_WRAP_STATUS = "Not live";
export const URUU_CURVE_STATUS = "Calculator only";
export const URUU_STANDARD = "ERC-20";

/** Blockscout v2 REST base for zkSync Era. */
export const URUU_BLOCKSCOUT_API = `https://zksync.blockscout.com/api/v2/tokens/${URUU_ADDRESS}`;

/** Block explorer entry for the URUU contract. */
export const URUU_EXPLORER = `https://zksync.blockscout.com/token/${URUU_ADDRESS}`;

/** Short, human-readable form of the address for compact display. */
export const uruuShort = `${URUU_ADDRESS.slice(0, 6)}…${URUU_ADDRESS.slice(-4)}`;

export type UruuTokenMeta = {
  name: string;
  symbol: string;
  decimals: number;
  totalSupply: string;
  holdersCount: number;
  reputation: string;
};

/** Last-known on-chain values from zkSync Blockscout (Aug 2026). */
export const URUU_FALLBACK_META: UruuTokenMeta = {
  name: "Camelot Excalibur URUU",
  symbol: URUU_TICK,
  decimals: 18,
  totalSupply: "100,000,000",
  holdersCount: 1,
  reputation: "ok",
};

/** Parse Blockscout token JSON into display-friendly fields. */
export function parseUruuTokenMeta(json: {
  name?: string;
  symbol?: string;
  decimals?: string;
  total_supply?: string;
  holders_count?: string;
  reputation?: string;
}): UruuTokenMeta {
  const decimals = Number(json.decimals ?? 18);
  const raw = json.total_supply ?? "0";
  const supply = formatTokenUnits(raw, decimals);
  return {
    name: json.name ?? URUU_NAME,
    symbol: json.symbol ?? URUU_TICK,
    decimals,
    totalSupply: supply,
    holdersCount: Number(json.holders_count ?? 0),
    reputation: json.reputation ?? "unknown",
  };
}

/** Format a base-unit string with `decimals` into a human-readable supply. */
export function formatTokenUnits(raw: string, decimals: number): string {
  const n = BigInt(raw);
  if (n === 0n) return "0";
  const base = 10n ** BigInt(decimals);
  const whole = n / base;
  const frac = n % base;
  if (frac === 0n) return whole.toLocaleString();
  const fracStr = frac.toString().padStart(decimals, "0").replace(/0+$/, "");
  return `${whole.toLocaleString()}.${fracStr}`;
}
