import { describe, expect, it } from "vitest";
import { BLACK_PEARL, PIRATE_GREETINGS, PLUNDER_RAILS, randomPirateGreeting } from "./blackPearl";

describe("blackPearl", () => {
  it("has four plunder rails", () => {
    expect(PLUNDER_RAILS).toHaveLength(4);
    expect(PLUNDER_RAILS.map((r) => r.id)).toContain("treasure_chest");
    expect(PLUNDER_RAILS.map((r) => r.id)).toContain("zk_sea");
  });

  it("returns a pirate greeting", () => {
    expect(PIRATE_GREETINGS).toContain(randomPirateGreeting());
  });
});
