import { describe, expect, it } from "vitest";
import { BLACK_PEARL, PIRATE_GREETINGS, PLUNDER_RAILS, randomPirateGreeting } from "./blackPearl";

describe("blackPearl", () => {
  it("has five plunder rails including Davy Jones booty", () => {
    expect(PLUNDER_RAILS).toHaveLength(5);
    expect(PLUNDER_RAILS.map((r) => r.id)).toContain("davy_jones_booty");
    expect(PLUNDER_RAILS.map((r) => r.id)).toContain("treasure_chest");
    expect(PLUNDER_RAILS.map((r) => r.id)).toContain("zk_sea");
  });

  it("returns a pirate greeting", () => {
    expect(PIRATE_GREETINGS).toContain(randomPirateGreeting());
  });
});
