import { describe, expect, it } from "vitest";
import { aetherionRespond } from "./aetherionV4";

describe("aetherionRespond swap guidance", () => {
  it.each(["atomic swap", "who are you", "what can you do"])(
    "describes the swap portal accurately for %s",
    (prompt) => {
      const response = aetherionRespond(prompt);

      expect(response).toMatch(/P2WSH output commitment/i);
      expect(response).toMatch(/local downloadable (?:request )?draft/i);
      expect(response).toMatch(/not HTLC safety/i);
      expect(response).toMatch(/does not sign or broadcast/i);
      expect(response).not.toMatch(/1:1 swap offer|HTLC sequence|verified locally/i);
    },
  );
});