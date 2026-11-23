import { describe, expect, it } from "vitest";
import {
  forwardSkyNetFrame,
  SKYNET_PROTOCOL,
  validateSkyNetFrame,
  type SkyNetFrame,
} from "./protocol";

const validFrame = (): SkyNetFrame<{ message: string }> => ({
  protocol: SKYNET_PROTOCOL,
  messageId: "msg_12345678",
  type: "service.request",
  from: "node-browser-01",
  to: "node-server-01",
  issuedAt: 1_700_000_000,
  expiresAt: 1_700_000_120,
  hopLimit: 4,
  trace: [],
  payload: { message: "hello" },
  auth: { keyId: "key-01", signature: "a".repeat(64) },
});

describe("SkyNet v2 frame boundary", () => {
  it("accepts a structurally valid, unexpired frame", () => {
    expect(validateSkyNetFrame(validFrame(), 1_700_000_050)).toBe(true);
  });

  it("rejects unsupported protocols and expired frames", () => {
    const wrongProtocol = { ...validFrame(), protocol: "skynet/1" };
    expect(validateSkyNetFrame(wrongProtocol, 1_700_000_050)).toBe(false);
    expect(validateSkyNetFrame(validFrame(), 1_700_000_120)).toBe(false);
  });

  it("rejects excessive TTL, hops, and oversized payloads", () => {
    expect(validateSkyNetFrame({ ...validFrame(), expiresAt: 1_700_000_400 }, 1_700_000_050)).toBe(false);
    expect(validateSkyNetFrame({ ...validFrame(), hopLimit: 99 }, 1_700_000_050)).toBe(false);
    expect(validateSkyNetFrame({
      ...validFrame(),
      payload: { data: "x".repeat(300_000) },
    }, 1_700_000_050)).toBe(false);
  });

  it("rejects malformed signatures and relay loops", () => {
    expect(validateSkyNetFrame({
      ...validFrame(),
      auth: { keyId: "key-01", signature: "short" },
    }, 1_700_000_050)).toBe(false);
    expect(validateSkyNetFrame({
      ...validFrame(),
      trace: ["node-browser-01"],
    }, 1_700_000_050)).toBe(false);
  });

  it("consumes one hop and rejects forwarding loops", () => {
    const frame = validFrame();
    const forwarded = forwardSkyNetFrame(frame, "node-relay-01");
    expect(forwarded?.hopLimit).toBe(3);
    expect(forwarded?.trace).toEqual(["node-relay-01"]);
    expect(forwardSkyNetFrame(forwarded!, "node-relay-01")).toBeNull();
    expect(forwardSkyNetFrame({ ...frame, hopLimit: 0 }, "node-relay-02")).toBeNull();
  });
});
