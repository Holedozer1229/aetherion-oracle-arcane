import { describe, expect, it } from "vitest";
import {
  SAIL_SEQUENCE_DAYS,
  SAIL_LAUNCH_SEQUENCE,
  advanceSailSequence,
  initialSailSequence,
  nextIncompleteDay,
  sailArtifact,
} from "./sailSequence";

describe("l1Sail sailSequence", () => {
  it("defines a 7-day launch sequence", () => {
    expect(SAIL_SEQUENCE_DAYS).toBe(7);
    expect(SAIL_LAUNCH_SEQUENCE).toHaveLength(7);
    expect(SAIL_LAUNCH_SEQUENCE[0].id).toBe("day1-genesis");
    expect(SAIL_LAUNCH_SEQUENCE[6].id).toBe("day7-sail-launch");
  });

  it("advances one day per sail without faking broadcast", () => {
    let state = initialSailSequence();
    expect(state.phase).toBe("idle");
    state = advanceSailSequence(state);
    expect(state.completedDays).toHaveLength(1);
    expect(state.phase).toBe("in-progress");
    expect(state.honesty.noFakeBroadcast).toBe(true);
  });

  it("completes after seven sail advances", () => {
    let state = initialSailSequence();
    for (let i = 0; i < SAIL_SEQUENCE_DAYS; i++) {
      state = advanceSailSequence(state);
    }
    expect(state.completedDays).toHaveLength(SAIL_SEQUENCE_DAYS);
    expect(state.phase).toBe("complete");
    expect(nextIncompleteDay(state.completedDays)).toBeUndefined();
  });

  it("artifact changes as days complete", () => {
    const start = initialSailSequence();
    const afterOne = advanceSailSequence(start);
    expect(afterOne.artifact).not.toBe(start.artifact);
    expect(sailArtifact({ completedDays: [], sailCount: 0, startedAt: "t" })).toMatch(/^0x/);
  });
});
