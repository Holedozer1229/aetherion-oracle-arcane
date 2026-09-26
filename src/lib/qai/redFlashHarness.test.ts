import { describe, expect, it } from "vitest";
import {
  buildRedFlashHarness,
  buildRedFlashHarnessPreimage,
  redFlashHarnessSeal,
  RED_FLASH_MS,
  RED_FLASH_COLOR,
  RED_FLASH_OPACITY,
} from "./redFlashHarness";

describe("redFlashHarness", () => {
  it("seal is deterministic from binding", () => {
    const input = {
      unitySeal: "0xb8de850dbc43a45f4487e4f18b4934c09ab03d078c50aa7acc6062a03b9f0f82" as const,
      bundleHash: "0x6e2902c645bfa49673ecb4c22383b5430082cd874b44154ee6e1382a17574fa0" as const,
      negativeVerdict: "NEGATIVE",
    };
    const a = redFlashHarnessSeal(input);
    const b = redFlashHarnessSeal(input);
    expect(a).toBe(b);
    expect(a).toMatch(/^0x[a-f0-9]{64}$/);
  });

  it("preimage encodes flash timing", () => {
    const p = buildRedFlashHarnessPreimage({
      unitySeal: "0xabc" as `0x${string}`,
      bundleHash: "0xdef" as `0x${string}`,
    });
    expect(p).toContain(`ms=${RED_FLASH_MS}`);
    expect(p).toContain(`color=${RED_FLASH_COLOR.replace("#", "")}`);
    expect(p).toContain("resolve=22ffaa");
  });

  it("builds artifact from repo receipts", () => {
    const h = buildRedFlashHarness();
    expect(h.kind).toBe("red-flash-harness");
    expect(h.harness.seal).toMatch(/^0x/);
    expect(h.phases.fracture.color).toBe(RED_FLASH_COLOR);
    expect(h.phases.fracture.opacity).toBe(RED_FLASH_OPACITY);
    expect(h.phases.fracture.ms).toBe(RED_FLASH_MS);
  });
});
