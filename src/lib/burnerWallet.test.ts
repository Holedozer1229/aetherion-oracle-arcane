import { describe, expect, it, beforeEach } from "vitest";
import { createBurnerWallet, isBurnerAddress, loadOrCreateBurner, readBurnerAddress, clearBurnerWallet } from "./burnerWallet";
import { connectInjectedWallet, dappUrlForRainbow, rainbowDeepLink } from "./rainbowDeepLink";
import { HELM_PIPELINES, helmPipelineById } from "./helmPipelines";

describe("burnerWallet", () => {
  beforeEach(() => {
    clearBurnerWallet();
  });

  it("mints a checksum address and remembers it in session", () => {
    const w = createBurnerWallet();
    expect(isBurnerAddress(w.address)).toBe(true);
    expect(w.privateKey?.startsWith("0x")).toBe(true);
    expect(readBurnerAddress()).toBe(w.address);
    const again = loadOrCreateBurner();
    expect(again.address).toBe(w.address);
    expect(again.source).toBe("session");
  });
});

describe("rainbowDeepLink", () => {
  it("encodes the dapp URL for Rainbow web and scheme", () => {
    expect(rainbowDeepLink("/live-ledger", "web")).toMatch(/^https:\/\/rainbow\.me\/dapp\?url=/);
    expect(rainbowDeepLink("/", "scheme")).toMatch(/^rainbow:\/\/dapp\?url=/);
    expect(dappUrlForRainbow("/helm")).toMatch(/\/helm$/);
  });

  it("connects an injected provider and refuses junk", async () => {
    const ok = await connectInjectedWallet({
      request: async () => ["0x5592CF5822Dea1c7AC79E17DDaBD67B2B095Db2A"],
      isRainbow: true,
    });
    expect(ok?.injected).toBe("rainbow");
    expect(ok?.address).toMatch(/^0x5592/);
    expect(await connectInjectedWallet(undefined)).toBeNull();
  });
});

describe("helmPipelines", () => {
  it("hooks vacuum, flywheel, ledger, sail, and URUU", () => {
    const ids = HELM_PIPELINES.map((p) => p.id);
    expect(ids).toEqual(expect.arrayContaining(["vacuum", "flywheel", "ledger", "sail", "uruu", "cosmos"]));
    expect(helmPipelineById("ledger")?.path).toBe("/live-ledger");
    expect(HELM_PIPELINES.every((p) => p.path.startsWith("/"))).toBe(true);
  });
});
