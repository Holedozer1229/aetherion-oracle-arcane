import { describe, expect, it } from "vitest";
import { BLACK_PEARL, PIRATE_GREETINGS, PLUNDER_RAILS, randomPirateGreeting } from "./blackPearl";

describe("blackPearl", () => {
  it("has six plunder rails including captain's cut", () => {
    expect(PLUNDER_RAILS).toHaveLength(6);
    expect(PLUNDER_RAILS.map((r) => r.id)).toContain("captains_cut");
    expect(PLUNDER_RAILS.map((r) => r.id)).toContain("davy_jones_booty");
    expect(PLUNDER_RAILS.map((r) => r.id)).toContain("treasure_chest");
    expect(PLUNDER_RAILS.map((r) => r.id)).toContain("zk_sea");
  });

  it("returns a pirate greeting", () => {
    expect(PIRATE_GREETINGS).toContain(randomPirateGreeting());
  });
});
