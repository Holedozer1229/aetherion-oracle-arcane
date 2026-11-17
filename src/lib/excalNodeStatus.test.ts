import { describe, expect, it } from "vitest";
import { parseExcalNodeStatus } from "./excalNodeStatus";

const validPayload = {
  network: "fork",
  online: true,
  height: 40445,
  tip_hash: "0000000000000000000abcdef",
  peer_count: 8,
  sync_status: "synced",
  updated_at: "2026-11-17T19:00:00.000Z",
};

describe("parseExcalNodeStatus", () => {
  it("accepts a valid status payload", () => {
    const status = parseExcalNodeStatus(validPayload);
    expect(status).not.toBeNull();
    expect(status?.height).toBe(40445);
    expect(status?.tipHash).toBe("0000000000000000000abcdef");
    expect(status?.peerCount).toBe(8);
  });

  it("accepts zero height and zero peers as real values", () => {
    const status = parseExcalNodeStatus({ ...validPayload, height: 0, peer_count: 0, tip_hash: "" });
    expect(status?.height).toBe(0);
    expect(status?.peerCount).toBe(0);
  });

  it("rejects missing or mistyped fields instead of fabricating values", () => {
    expect(parseExcalNodeStatus(null)).toBeNull();
    expect(parseExcalNodeStatus({})).toBeNull();
    expect(parseExcalNodeStatus({ ...validPayload, height: "40445" })).toBeNull();
    expect(parseExcalNodeStatus({ ...validPayload, online: "yes" })).toBeNull();
    expect(parseExcalNodeStatus({ ...validPayload, peer_count: -1 })).toBeNull();
    expect(parseExcalNodeStatus({ ...validPayload, updated_at: "not-a-date" })).toBeNull();
  });
});
