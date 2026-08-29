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

/** Block explorer entry for the URUU contract. */
export const URUU_EXPLORER = `https://zksync.blockscout.com/token/${URUU_ADDRESS}`;

/** Short, human-readable form of the address for compact display. */
export const uruuShort = `${URUU_ADDRESS.slice(0, 6)}…${URUU_ADDRESS.slice(-4)}`;
