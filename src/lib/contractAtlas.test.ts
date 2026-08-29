import { describe, expect, it } from "vitest";
import { TREASURE_VAULT } from "./pirateTreasureFunding";
import { FLYWHEEL_BERTH } from "./unchartedDustFlywheel";
import { URUU_ADDRESS } from "./uruu";
import {
  atlasNodes,
  buildContractAtlas,
  optimizeSteps,
  profitFlow,
} from "./contractAtlas";
import { EXCAL_CREATE2_PREDICTED } from "./eip7949Excal";
import { UMBRELLA_CREATE2_PREDICTED } from "./umbrellaBackstop";

describe("contractAtlas", () => {
  it("lists own wallets, predicted berth, live URUU, and third-party rails", () => {
    const ids = atlasNodes().map((n) => n.id);
    expect(ids).toContain("vault");
    expect(ids).toContain("skynt");
    expect(ids).toContain("operator");
    expect(ids).toContain("berth");
    expect(ids).toContain("uruu");
    expect(ids).toContain("create2");
    expect(ids).toContain("zksync-diamond");
    expect(ids).toContain("wormhole-bridge");
    expect(ids).toContain("sol-program");
    expect(ids).toContain("ghost");
    expect(ids).toContain("scavenger");
    expect(ids).toContain("remix-shaped");
    expect(ids).toContain("umbrella");
    expect(atlasNodes().find((n) => n.id === "scavenger")?.address).toBe(EXCAL_CREATE2_PREDICTED);
    expect(atlasNodes().find((n) => n.id === "umbrella")?.address).toBe(UMBRELLA_CREATE2_PREDICTED);
    expect(atlasNodes().find((n) => n.id === "vault")?.address).toBe(TREASURE_VAULT);
    expect(atlasNodes().find((n) => n.id === "berth")?.address).toBe(FLYWHEEL_BERTH);
    expect(atlasNodes().find((n) => n.id === "uruu")?.address).toBe(URUU_ADDRESS);
  });

  it("does not treat 137 ETH as a deployed contract", () => {
    const ghost = atlasNodes().find((n) => n.id === "ghost");
    expect(ghost?.kind).toBe("ledger_only");
    expect(ghost?.deployed).toBe(false);
    expect(ghost?.address).toBe("ledger-only");
  });

  it("marks the berth and Solana program as not live", () => {
    const atlas = buildContractAtlas();
    expect(atlas.nodes.find((n) => n.id === "berth")?.deployed).toBe(false);
    expect(atlas.nodes.find((n) => n.id === "sol-program")?.deployed).toBe(false);
    expect(atlas.honesty.predictedEmptyBerth).toBe(true);
    expect(atlas.honesty.solanaProgramPending).toBe(true);
  });

  it("optimizes broadcast unblock before docking the empty berth", () => {
    const steps = optimizeSteps();
    expect(steps[0].id).toBe("unblock-broadcast");
    expect(steps.find((s) => s.id === "dock-excal")!.rank).toBeGreaterThan(
      steps.find((s) => s.id === "sweep-zksync")!.rank,
    );
    expect(steps.find((s) => s.id === "dock-berth")!.rank).toBeGreaterThan(
      steps.find((s) => s.id === "dock-excal")!.rank,
    );
    expect(profitFlow().every((e) => e.live === false || e.from === "create2")).toBe(true);
  });

  it("can flip liveDeployed without inventing the ghost galleon", () => {
    const atlas = buildContractAtlas({ liveDeployed: { uruu: true, berth: false } });
    expect(atlas.nodes.find((n) => n.id === "uruu")?.deployed).toBe(true);
    expect(atlas.nodes.find((n) => n.id === "ghost")?.kind).toBe("ledger_only");
  });
});
