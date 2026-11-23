/**
 * Experimental chat-work envelope.
 *
 * This module deliberately does not define an ergotropic algorithm or mint rewards.
 * A separately reviewed engine must supply execute/verify callbacks; the server must
 * independently verify every transcript before it can affect accounting.
 */

export const CHAT_WORK_PROTOCOL = "aetherion-chat-work/0.1" as const;

export interface ChatWorkChallenge {
  protocol: typeof CHAT_WORK_PROTOCOL;
  challengeId: string;
  networkId: string;
  height: number;
  parentHash: string;
  algorithmId: string;
  parameterSetHash: string;
  taskCommitment: string;
  issuedAt: number;
  expiresAt: number;
  workLimit: number;
}

export interface ChatWorkTranscript {
  challengeId: string;
  algorithmId: string;
  parameterSetHash: string;
  taskCommitment: string;
  traceCommitment: string;
  resultCommitment: string;
  workUnits: number;
}

export interface ChatWorkProof extends ChatWorkTranscript {
  protocol: typeof CHAT_WORK_PROTOCOL;
  submittedAt: number;
}

export interface ChatWorkExecution {
  traceCommitment: string;
  resultCommitment: string;
  workUnits: number;
}

export type ChatWorkExecutor = (
  challenge: Readonly<ChatWorkChallenge>,
  signal?: AbortSignal,
) => Promise<ChatWorkExecution>;

export type ChatWorkVerifier = (
  challenge: Readonly<ChatWorkChallenge>,
  transcript: Readonly<ChatWorkTranscript>,
) => Promise<{ valid: boolean; reason?: string }>;

/** Stable JSON for the deliberately flat, string/number-only protocol records. */
export function canonicalChatWorkJson(value: Record<string, string | number>): string {
  const keys = Object.keys(value).sort();
  return `{${keys.map((key) => `${JSON.stringify(key)}:${JSON.stringify(value[key])}`).join(",")}}`;
}

export async function chatWorkSha256(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

const HASH = /^[0-9a-f]{64}$/;

export function validateChatWorkChallenge(
  challenge: ChatWorkChallenge,
  now = Date.now(),
): string[] {
  const errors: string[] = [];
  if (challenge.protocol !== CHAT_WORK_PROTOCOL) errors.push("unsupported protocol");
  if (!challenge.challengeId || challenge.challengeId.length > 128) errors.push("invalid challengeId");
  if (!challenge.networkId || challenge.networkId.length > 128) errors.push("invalid networkId");
  if (!Number.isSafeInteger(challenge.height) || challenge.height < 0) errors.push("invalid height");
  if (!HASH.test(challenge.parentHash)) errors.push("invalid parentHash");
  if (!challenge.algorithmId || challenge.algorithmId.length > 128) errors.push("invalid algorithmId");
  if (!HASH.test(challenge.parameterSetHash)) errors.push("invalid parameterSetHash");
  if (!HASH.test(challenge.taskCommitment)) errors.push("invalid taskCommitment");
  if (!Number.isSafeInteger(challenge.issuedAt) || !Number.isSafeInteger(challenge.expiresAt)) errors.push("invalid timestamps");
  if (challenge.expiresAt <= challenge.issuedAt) errors.push("expiry must follow issue time");
  if (challenge.issuedAt > now + 60_000) errors.push("challenge issued in the future");
  if (challenge.expiresAt <= now) errors.push("challenge expired");
  if (!Number.isSafeInteger(challenge.workLimit) || challenge.workLimit < 1 || challenge.workLimit > 10_000_000) errors.push("workLimit out of bounds");
  return errors;
}

/**
 * Runs an injected engine and returns a proof envelope. The callback is not trusted:
 * this only packages its output; server-side verification remains mandatory.
 */
export async function executeChatWork(
  challenge: ChatWorkChallenge,
  executor: ChatWorkExecutor,
  options: { now?: number; signal?: AbortSignal } = {},
): Promise<ChatWorkProof> {
  const errors = validateChatWorkChallenge(challenge, options.now ?? Date.now());
  if (errors.length) throw new Error(`Invalid chat-work challenge: ${errors.join("; ")}`);

  const execution = await executor(challenge, options.signal);
  if (!HASH.test(execution.traceCommitment) || !HASH.test(execution.resultCommitment)) {
    throw new Error("Engine returned a malformed commitment");
  }
  if (!Number.isSafeInteger(execution.workUnits) || execution.workUnits < 1 || execution.workUnits > challenge.workLimit) {
    throw new Error("Engine workUnits outside challenge limit");
  }

  return {
    protocol: CHAT_WORK_PROTOCOL,
    challengeId: challenge.challengeId,
    algorithmId: challenge.algorithmId,
    parameterSetHash: challenge.parameterSetHash,
    taskCommitment: challenge.taskCommitment,
    traceCommitment: execution.traceCommitment,
    resultCommitment: execution.resultCommitment,
    workUnits: execution.workUnits,
    submittedAt: options.now ?? Date.now(),
  };
}

/** Calls an independent verifier; malformed, mismatched, or expired proofs fail closed. */
export async function verifyChatWorkProof(
  challenge: ChatWorkChallenge,
  proof: ChatWorkProof,
  verifier: ChatWorkVerifier,
  now = Date.now(),
): Promise<{ valid: boolean; reason: string }> {
  const challengeErrors = validateChatWorkChallenge(challenge, now);
  if (challengeErrors.length) return { valid: false, reason: challengeErrors.join("; ") };
  if (proof.protocol !== CHAT_WORK_PROTOCOL) return { valid: false, reason: "unsupported proof protocol" };
  if (
    proof.challengeId !== challenge.challengeId ||
    proof.algorithmId !== challenge.algorithmId ||
    proof.parameterSetHash !== challenge.parameterSetHash ||
    proof.taskCommitment !== challenge.taskCommitment
  ) return { valid: false, reason: "proof does not bind to challenge" };
  if (!HASH.test(proof.traceCommitment) || !HASH.test(proof.resultCommitment)) {
    return { valid: false, reason: "malformed proof commitment" };
  }
  if (!Number.isSafeInteger(proof.workUnits) || proof.workUnits < 1 || proof.workUnits > challenge.workLimit) {
    return { valid: false, reason: "workUnits outside challenge limit" };
  }
  if (!Number.isSafeInteger(proof.submittedAt) || proof.submittedAt < challenge.issuedAt || proof.submittedAt > challenge.expiresAt) {
    return { valid: false, reason: "submission outside challenge window" };
  }

  try {
    const result = await verifier(challenge, proof);
    return result.valid
      ? { valid: true, reason: "independently verified" }
      : { valid: false, reason: result.reason ?? "verifier rejected transcript" };
  } catch {
    return { valid: false, reason: "verifier error; rejected fail-closed" };
  }
}
