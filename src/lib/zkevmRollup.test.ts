import { describe, expect, it } from "vitest";
import {
  buildZkevmRollupManifest,
  ROLLUP_COMMAND_CENTER,
  ZKEVM_BRIDGE_PATH,
  ZKEVM_ROLLUP_RUNBOOK_STEPS,
} from "./zkevmRollup";

describe("zkevmRollup", () => {
  it("builds manifest with live zkEVM legs and URUU", () => {
    const m = buildZkevmRollupManifest();
    expect(m.name).toBe("sphinxos-zkevm-rollup");
    expect(m.zkevm.zkSyncEra.chainId).toBe(324);
    expect(m.zkevm.polygonZkEvm.chainId).toBe(1101);
    expect(m.zkevm.uruu.status).toBe("live");
    expect(m.bootyEth).toBeGreaterThanOrEqual(137);
    expect(m.solanaSolBudget).toBeGreaterThan(2000);
    expect(m.deployCommands).toContain("npm run mainnet");
    expect(m.deployCommands).toContain("npm run claim:withdrawal");
  });

  it("exposes command center and bridge paths", () => {
    expect(ROLLUP_COMMAND_CENTER).toBe("/rollup");
    expect(ZKEVM_BRIDGE_PATH).toContain("mainnet");
  });

  it("documents operator runbook steps", () => {
    expect(ZKEVM_ROLLUP_RUNBOOK_STEPS.length).toBeGreaterThanOrEqual(5);
    expect(ZKEVM_ROLLUP_RUNBOOK_STEPS[0].command).toMatch(/npm test/);
    expect(ZKEVM_ROLLUP_RUNBOOK_STEPS.some((s) => s.command === "npm run mainnet")).toBe(true);
  });
});
