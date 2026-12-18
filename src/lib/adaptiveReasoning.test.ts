import { describe, expect, it } from "vitest";
import { assessReasoningTask } from "./adaptiveReasoning";

describe("adaptive reasoning profile", () => {
  it("keeps simple prompts concise", () => {
    const profile = assessReasoningTask("What time is it?");
    expect(profile.mode).toBe("direct");
    expect(profile.maxContextChars).toBeLessThan(20_000);
  });

  it("allocates more conversation context for multi-step tasks", () => {
    const simple = assessReasoningTask("What is a hash?");
    const complex = assessReasoningTask("Analyze, compare, and explain these assumptions step by step.");
    expect(complex.mode).toBe("structured");
    expect(complex.maxContextChars).toBeGreaterThan(simple.maxContextChars);
    expect(complex.checks).toContain("check dependencies and edge cases");
  });

  it("selects verification mode for security-sensitive requests", () => {
    const profile = assessReasoningTask("Review this wallet private key and transaction");
    expect(profile.mode).toBe("verify");
    expect(profile.checks).toContain("state limits; do not claim unperformed actions");
  });
});
