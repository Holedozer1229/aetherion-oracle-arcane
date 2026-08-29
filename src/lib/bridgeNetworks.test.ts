import { describe, expect, it } from "vitest";
import { BRIDGE_PROFILES, allFaucets } from "@/lib/bridgeNetworks";
import { bridgeWalletDeepLinks, metamaskDappLink, rainbowDappLink } from "@/lib/walletDeepLinks";

describe("bridgeNetworks", () => {
  it("mainnet profile targets zkSync Era 324 and Polygon zkEVM 1101", () => {
    const p = BRIDGE_PROFILES.mainnet;
    expect(p.source.chainId).toBe(324);
    expect(p.zkevm.chainId).toBe(1101);
    expect(p.solana.cluster).toBe("mainnet-beta");
    expect(allFaucets(p)).toHaveLength(0);
  });

  it("faucet lab exposes Cardona, Sepolia, and Solana Devnet drips", () => {
    const p = BRIDGE_PROFILES["faucet-lab"];
    expect(p.zkevm.chainId).toBe(2442);
    expect(p.source.chainId).toBe(300);
    expect(p.solana.programLive).toBe(true);
    const urls = allFaucets(p).map((f) => f.url);
    expect(urls.some((u) => u.includes("faucet"))).toBe(true);
    expect(urls.some((u) => u.includes("solana"))).toBe(true);
  });
});

describe("walletDeepLinks", () => {
  it("builds MetaMask and Rainbow dapp links for /bridge", () => {
    expect(metamaskDappLink("/bridge")).toMatch(/metamask\.app\.link\/dapp\//);
    expect(metamaskDappLink("/bridge")).toContain("/bridge");
    expect(rainbowDappLink("/bridge")).toMatch(/rainbow\.me\/dapp\?url=/);
    const links = bridgeWalletDeepLinks("/bridge");
    expect(links.map((l) => l.id)).toEqual(["metamask", "rainbow"]);
  });
});
