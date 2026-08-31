import { describe, expect, it } from "vitest";
import {
  COS_ZERO,
  UNITY_SEAL_PARAGRAPH,
  fxUnity,
  unityDigest,
  unitySealTraceLines,
} from "./unitySeal";

describe("unitySeal", () => {
  it("COS_ZERO equals cos(0)", () => {
    expect(COS_ZERO).toBe(1);
    expect(Math.cos(0)).toBe(COS_ZERO);
  });

  it("fxUnity always returns 1 at identity and elsewhere", () => {
    expect(fxUnity(1)).toBe(1);
    expect(fxUnity(0)).toBe(1);
    expect(fxUnity(42)).toBe(1);
    expect(fxUnity(1)).toBe(Math.cos(0));
  });

  it("unityDigest hashes cos(0):x=1:seed", async () => {
    const digest = await unityDigest("test-seed");
    expect(digest).toMatch(/^[0-9a-f]{64}$/);
    expect(await unityDigest("test-seed")).toBe(digest);
    expect(await unityDigest("other")).not.toBe(digest);
  });

  it("unitySealTraceLines reports cos(0), f(1), and digest", async () => {
    const lines = await unitySealTraceLines("vitest");
    expect(lines.join("\n")).toMatch(/cos\(0\) = 1/);
    expect(lines.join("\n")).toMatch(/f\(1\) = 1/);
    expect(lines.some((l) => /^[0-9a-f]{64}$/.test(l))).toBe(true);
  });

  it("UNITY_SEAL_PARAGRAPH labels speculation", () => {
    expect(UNITY_SEAL_PARAGRAPH).toMatch(/cos\(0\)=1/i);
    expect(UNITY_SEAL_PARAGRAPH).toMatch(/specul/i);
  });
});
