/**
 * Camelot Fair: Rise of Excalibur — SkyNet game bridge contract.
 *
 * This defines messages and validation boundaries only. It does not custody,
 * transfer, mint, or award EXCAL. A trusted game backend and chain adapter
 * must verify wallet ownership, game-session state, transaction finality,
 * and anti-cheat evidence before applying economic effects.
 */

export const CAMELOT_GAME_ID = "camelot-fair-rise-of-excalibur";
export const CAMELOT_GAME_PROTOCOL = "aetherion-camelot-game/1";

export type CamelotGameEvent =
  | "player.authenticate"
  | "player.session.open"
  | "player.session.close"
  | "wallet.balance.request"
  | "wallet.balance.result"
  | "gameplay.action.commit"
  | "gameplay.result.attest"
  | "economy.quote.request"
  | "economy.quote.result"
  | "economy.payment.intent"
  | "economy.payment.confirmed"
  | "economy.reward.proposed"
  | "economy.reward.settled";

export type CamelotActivity =
  | "arena_match"
  | "campaign_mission"
  | "tournament"
  | "forge_crafting"
  | "cosmetic_market";

export interface CamelotGameEnvelope<T = unknown> {
  protocol: typeof CAMELOT_GAME_PROTOCOL;
  gameId: typeof CAMELOT_GAME_ID;
  eventId: string;
  event: CamelotGameEvent;
  playerId: string;
  sessionId: string;
  issuedAt: number;
  expiresAt: number;
  payload: T;
  /** Signature over canonical envelope fields, verified by the receiving service. */
  signature: { keyId: string; value: string };
}

export interface CamelotPlayerSession {
  playerId: string;
  sessionId: string;
  nodeId: string;
  /** Wallet address is public identifier only; never send seed phrases/private keys. */
  walletAddress?: string;
  activity: CamelotActivity;
  openedAt: number;
  expiresAt: number;
}

export interface CamelotGameplayAttestation {
  matchId: string;
  playerId: string;
  rulesetHash: string;
  buildHash: string;
  resultCommitment: string;
  antiCheatVersion: string;
  /** Server-issued nonce prevents replaying old match results. */
  challengeNonce: string;
  completedAt: number;
}

export interface CamelotEconomyQuote {
  quoteId: string;
  playerId: string;
  activity: CamelotActivity;
  asset: "EXCAL";
  amountAtomic: string;
  purpose: "entry" | "crafting" | "cosmetic" | "market";
  expiresAt: number;
  /** Quote is informational until the chain adapter returns a finalized receipt. */
}

const ID = /^[A-Za-z0-9_-]{8,128}$/;
const HEX32 = /^[a-f0-9]{64}$/;
const SIGNATURE = /^[A-Za-z0-9_+/=-]{32,512}$/;
const ADDRESS = /^[A-Za-z0-9]{20,128}$/;

/** Structural checks only; callers must still verify signature and authorization. */
export function validateCamelotEnvelope(
  value: unknown,
  nowSeconds = Math.floor(Date.now() / 1000),
): value is CamelotGameEnvelope {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const e = value as Partial<CamelotGameEnvelope>;
  if (e.protocol !== CAMELOT_GAME_PROTOCOL || e.gameId !== CAMELOT_GAME_ID) return false;
  if (typeof e.eventId !== "string" || !ID.test(e.eventId)) return false;
  if (typeof e.playerId !== "string" || !ID.test(e.playerId)) return false;
  if (typeof e.sessionId !== "string" || !ID.test(e.sessionId)) return false;
  if (![
    "player.authenticate", "player.session.open", "player.session.close",
    "wallet.balance.request", "wallet.balance.result", "gameplay.action.commit",
    "gameplay.result.attest", "economy.quote.request", "economy.quote.result",
    "economy.payment.intent", "economy.payment.confirmed",
    "economy.reward.proposed", "economy.reward.settled",
  ].includes(e.event ?? "")) return false;
  if (!Number.isSafeInteger(e.issuedAt) || !Number.isSafeInteger(e.expiresAt)) return false;
  if (e.issuedAt! > nowSeconds + 30 || e.expiresAt! <= nowSeconds) return false;
  if (e.expiresAt! <= e.issuedAt! || e.expiresAt! - e.issuedAt! > 300) return false;
  if (!e.signature || typeof e.signature.keyId !== "string" ||
      typeof e.signature.value !== "string" || !SIGNATURE.test(e.signature.value)) return false;
  try {
    return new TextEncoder().encode(JSON.stringify(e)).byteLength <= 64 * 1024;
  } catch {
    return false;
  }
}

/** Never accept client-asserted token balances or client-only match outcomes as settlement. */
export function validateCamelotGameplayAttestation(
  value: unknown,
): value is CamelotGameplayAttestation {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const a = value as Partial<CamelotGameplayAttestation>;
  return typeof a.matchId === "string" && ID.test(a.matchId) &&
    typeof a.playerId === "string" && ID.test(a.playerId) &&
    typeof a.rulesetHash === "string" && HEX32.test(a.rulesetHash) &&
    typeof a.buildHash === "string" && HEX32.test(a.buildHash) &&
    typeof a.resultCommitment === "string" && HEX32.test(a.resultCommitment) &&
    typeof a.antiCheatVersion === "string" && a.antiCheatVersion.length > 0 &&
    typeof a.challengeNonce === "string" && ID.test(a.challengeNonce) &&
    Number.isSafeInteger(a.completedAt);
}

/** Addresses are public; private keys and seed phrases must never cross this bridge. */
export function isPlausiblePublicWalletAddress(value: unknown): value is string {
  return typeof value === "string" && ADDRESS.test(value);
}
