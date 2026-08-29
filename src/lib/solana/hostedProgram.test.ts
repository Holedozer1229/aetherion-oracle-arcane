import { describe, expect, it } from "vitest";
import { hostedProgramUrls } from "./hostedProgram";

describe("hostedProgram", () => {
  it("exposes same-origin Solana artifact URLs", () => {
    const urls = hostedProgramUrls("https://www.excaliburcrypto.com");
    expect(urls.idl).toBe("https://www.excaliburcrypto.com/solana/fair_lattice.json");
    expect(urls.manifest).toContain("/solana/manifest.json");
    expect(urls.devnetDeployment).toContain("/solana/deployments/devnet.json");
  });
});
