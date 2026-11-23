import { describe, expect, it } from "vitest";
import {
  CAMELOT_GAME_ID,
  CAMELOT_GAME_PROTOCOL,
  validateCamelotEnvelope,
  validateCamelotGameplayAttestation,
  isPlausiblePublicWalletAddress,
  type CamelotGameEnvelope,
} from "./camelotGameBridge";

const frame = (): CamelotGameEnvelope => ({
  protocol: CAMELOT_GAME_PROTOCOL,
  gameId: CAMELOT_GAME_ID,
  eventId: "event_12345678",
  event: "player.session.open",
  playerId: "player_12345678",
  sessionId: "session_12345678",
  issuedAt: 1_700_000_000,
  expiresAt: 1_700_000_120,
  payload: {},
  signature: { keyId: "key-01", value: "s".repeat(64) },
});

describe("Camelot Fair SkyNet bridge", () => {
  it("accepts valid unexpired game events", () => {
    expect(validateCamelotEnvelope(frame(), 1_700_000_050)).toBe(true);
  });

  it("rejects expired, wrong-game, and overlong events", () => {
    expect(validateCamelotEnvelope(frame(), 1_700_000_120)).toBe(false);
    expect(validateCamelotEnvelope({ ...frame(), gameId: "other-game" }, 1_700_000_050)).toBe(false);
    expect(validateCamelotEnvelope({ ...frame(), expiresAt: 1_700_000_500 }, 1_700_000_050)).toBe(false);
  });

  it("requires server-verifiable match commitments", () => {
    const valid = {
      matchId: "match_12345678",
      playerId: "player_12345678",
      rulesetHash: "a".repeat(64),
      buildHash: "b".repeat(64),
      resultCommitment: "c".repeat(64),
      antiCheatVersion: "server-ac-1",
      challengeNonce: "nonce_12345678",
      completedAt: 1_700_000_000,
    };
    expect(validateCamelotGameplayAttestation(valid)).toBe(true);
    expect(validateCamelotGameplayAttestation({ ...valid, resultCommitment: "not-a-hash" })).toBe(false);
  });

  it("accepts only plausible public wallet address strings", () => {
    expect(isPlausiblePublicWalletAddress("A".repeat(32))).toBe(true);
    expect(isPlausiblePublicWalletAddress("seed phrase never")).toBe(false);
    expect(isPlausiblePublicWalletAddress("short")).toBe(false);
  });
});
