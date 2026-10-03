import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import {
  getMetaMaskDeepLink,
  isMobileBrowser,
  ETH_MAINNET_CHAIN,
} from "./walletConnect";

vi.mock("@metamask/sdk", () => {
  class MetaMaskSDK {
    connect = vi.fn(async () => ["0x1111111111111111111111111111111111111111"]);
    terminate = vi.fn(async () => {});
    getProvider = vi.fn(() => ({
      request: vi.fn(async ({ method }: { method: string }) => {
        if (method === "eth_chainId") return "0x1";
        if (method === "eth_accounts") return ["0x1111111111111111111111111111111111111111"];
        return null;
      }),
      on: vi.fn(),
      removeListener: vi.fn(),
      isMetaMask: true,
    }));
    isExtensionActive = vi.fn(() => false);
  }
  return { MetaMaskSDK };
});

describe("walletConnect", () => {
  beforeEach(() => {
    vi.stubGlobal("window", {
      location: { origin: "https://www.excaliburcrypto.com", pathname: "/bridge/booty", search: "" },
      ethereum: undefined,
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it("builds MetaMask deep link with host + path pattern", () => {
    const link = getMetaMaskDeepLink("/bridge/booty");
    expect(link).toMatch(/^https:\/\/metamask\.app\.link\/dapp\/[^/]+\/bridge\/booty$/);
  });

  it("detects mobile user agents", () => {
    vi.stubGlobal("navigator", { userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)" });
    expect(isMobileBrowser()).toBe(true);
    vi.stubGlobal("navigator", { userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X)" });
    expect(isMobileBrowser()).toBe(false);
  });

  it("connects via mocked MetaMask SDK", async () => {
    const mod = await import("./walletConnect");
    const addr = await mod.connectMetaMaskSdk();
    expect(mod.getActiveConnector()).toBe("metamask-sdk");
    expect(addr).toMatch(/^0x[a-fA-F0-9]{40}$/);
    await mod.disconnectWallet();
    expect(mod.getActiveConnector()).toBe(null);
  });

  it("defines mainnet chain for switchToMainnet", () => {
    expect(ETH_MAINNET_CHAIN.chainId).toBe(1);
    expect(ETH_MAINNET_CHAIN.hexChainId).toBe("0x1");
  });
});
