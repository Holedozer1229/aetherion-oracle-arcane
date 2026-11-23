/**
 * SkyNet v2 common wire contract.
 *
 * This is a validation/type boundary, not a transport or identity implementation.
 * WebRTC's DTLS protects a connection; it does not by itself authenticate an
 * Aetherion node's application identity. Verify signatures/capabilities before
 * dispatching any received frame.
 */

export const SKYNET_PROTOCOL = "aetherion-skynet/2";
export const SKYNET_MAX_FRAME_BYTES = 256 * 1024;
export const SKYNET_MAX_HOPS = 8;
export const SKYNET_MAX_TTL_SECONDS = 5 * 60;

export type SkyNetNodeKind =
  | "browser"
  | "desktop"
  | "handheld"
  | "server"
  | "compute-worker"
  | "excal-node"
  | "gateway";

export type SkyNetService =
  | "chat-relay"
  | "model-inference"
  | "knowledge-sync"
  | "storage"
  | "compute"
  | "mining-proof"
  | "excal-observer";

export type SkyNetMessageType =
  | "peer.hello"
  | "peer.heartbeat"
  | "peer.capabilities"
  | "service.request"
  | "service.response"
  | "service.error"
  | "data.sync"
  | "compute.challenge"
  | "compute.proof";

export interface SkyNetNodeDescriptor {
  protocol: typeof SKYNET_PROTOCOL;
  nodeId: string;
  kind: SkyNetNodeKind;
  publicKey: string;
  services: SkyNetService[];
  softwareVersion: string;
}

export interface SkyNetFrame<T = unknown> {
  protocol: typeof SKYNET_PROTOCOL;
  messageId: string;
  type: SkyNetMessageType;
  from: string;
  /** Omit for a topic broadcast. Broadcast dispatch still requires authorization. */
  to?: string;
  topic?: string;
  issuedAt: number;
  expiresAt: number;
  hopLimit: number;
  trace: string[];
  /** Opaque application payload. Never put private chat history in public topics. */
  payload: T;
  auth: {
    keyId: string;
    signature: string;
  };
}

const NODE_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{2,127}$/;
const ID = /^[A-Za-z0-9_-]{8,128}$/;
const HEX_OR_BASE64URL = /^[A-Za-z0-9_+/=-]{32,512}$/;

export function validateSkyNetFrame(
  value: unknown,
  nowSeconds = Math.floor(Date.now() / 1000),
): value is SkyNetFrame {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const frame = value as Partial<SkyNetFrame>;
  if (frame.protocol !== SKYNET_PROTOCOL) return false;
  if (typeof frame.messageId !== "string" || !ID.test(frame.messageId)) return false;
  if (!frame.type || ![
    "peer.hello", "peer.heartbeat", "peer.capabilities",
    "service.request", "service.response", "service.error",
    "data.sync", "compute.challenge", "compute.proof",
  ].includes(frame.type)) return false;
  if (typeof frame.from !== "string" || !NODE_ID.test(frame.from)) return false;
  if (frame.to !== undefined && (typeof frame.to !== "string" || !NODE_ID.test(frame.to))) return false;
  if (frame.topic !== undefined && (typeof frame.topic !== "string" || frame.topic.length > 128)) return false;
  if (!Number.isSafeInteger(frame.issuedAt) || !Number.isSafeInteger(frame.expiresAt)) return false;
  if (frame.issuedAt! > nowSeconds + 30 || frame.expiresAt! <= nowSeconds) return false;
  if (frame.expiresAt! <= frame.issuedAt! || frame.expiresAt! - frame.issuedAt! > SKYNET_MAX_TTL_SECONDS) return false;
  if (!Number.isInteger(frame.hopLimit) || frame.hopLimit! < 0 || frame.hopLimit! > SKYNET_MAX_HOPS) return false;
  if (!Array.isArray(frame.trace) || frame.trace.length > SKYNET_MAX_HOPS + 1) return false;
  if (frame.trace.some((node) => typeof node !== "string" || !NODE_ID.test(node))) return false;
  if (frame.trace.includes(frame.from)) return false;
  if (!frame.auth || typeof frame.auth !== "object") return false;
  if (typeof frame.auth.keyId !== "string" || frame.auth.keyId.length > 128) return false;
  if (typeof frame.auth.signature !== "string" || !HEX_OR_BASE64URL.test(frame.auth.signature)) return false;
  try {
    const bytes = new TextEncoder().encode(JSON.stringify(frame)).byteLength;
    if (bytes > SKYNET_MAX_FRAME_BYTES) return false;
  } catch {
    return false;
  }
  return true;
}

/** Return a copy safe to forward after consuming one hop; loops and exhausted TTLs fail closed. */
export function forwardSkyNetFrame<T>(
  frame: SkyNetFrame<T>,
  forwardingNodeId: string,
): SkyNetFrame<T> | null {
  if (!NODE_ID.test(forwardingNodeId) || frame.hopLimit <= 0) return null;
  if (frame.from === forwardingNodeId || frame.trace.includes(forwardingNodeId)) return null;
  return {
    ...frame,
    hopLimit: frame.hopLimit - 1,
    trace: [...frame.trace, forwardingNodeId],
  };
}
