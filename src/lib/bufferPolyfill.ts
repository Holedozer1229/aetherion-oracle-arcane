import { Buffer } from "buffer";

/** Install Node Buffer on globalThis for Solana wallet-adapter / web3.js. */
const g = globalThis as typeof globalThis & { Buffer?: typeof Buffer; global?: typeof globalThis };
g.Buffer = g.Buffer ?? Buffer;
g.global = g.global ?? g;
