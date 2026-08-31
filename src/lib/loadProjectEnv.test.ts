import { describe, expect, it } from "vitest";
import { parseProjectEnvText, projectEnvKeyPresent } from "./loadProjectEnv";

describe("loadProjectEnv", () => {
  it("parses .env lines without overwriting quotes", () => {
    const parsed = parseProjectEnvText(`
# comment
TREASURE_BRIDGE_PRIVATE_KEY=abc123
ETHEREUM_RPC="https://example.com"
`);
    expect(parsed.TREASURE_BRIDGE_PRIVATE_KEY).toBe("abc123");
    expect(parsed.ETHEREUM_RPC).toBe("https://example.com");
  });

  it("projectEnvKeyPresent is false when key absent", () => {
    const prev = process.env.TREASURE_BRIDGE_PRIVATE_KEY;
    delete process.env.TREASURE_BRIDGE_PRIVATE_KEY;
    delete process.env.PRIVATE_KEY;
    expect(projectEnvKeyPresent()).toBe(false);
    if (prev) process.env.TREASURE_BRIDGE_PRIVATE_KEY = prev;
  });
});
