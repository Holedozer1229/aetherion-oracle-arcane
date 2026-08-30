import { describe, expect, it, beforeEach } from "vitest";
import { createBurnerWallet, isBurnerAddress, loadOrCreateBurner, readBurnerAddress, clearBurnerWallet } from "./burnerWallet";
import { connectInjectedWallet, dappUrlForRainbow, rainbowDeepLink } from "./rainbowDeepLink";
import { HELM_PIPELINES, HELM_REQUIRED_SCRIPTS, helmPipelineById, parseFeedHint } from "./helmPipelines";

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
      request: async ({ method }) => {
        if (method === "eth_requestAccounts") return ["0x5592CF5822Dea1c7AC79E17DDaBD67B2B095Db2A"];
        if (method === "wallet_switchEthereumChain") return null;
        if (method === "eth_chainId") return "0x1";
        return null;
      },
      isRainbow: true,
    });
    expect(ok?.injected).toBe("rainbow");
    expect(ok?.address).toMatch(/^0x5592/);
    expect(ok?.chainId).toBe("0x1");
    expect(await connectInjectedWallet(undefined)).toBeNull();
  });
});

describe("helmPipelines", () => {
  it("hooks vacuum, flywheel, ledger, sail, URUU, and booty rails", () => {
    const ids = HELM_PIPELINES.map((p) => p.id);
    expect(ids).toEqual(
      expect.arrayContaining([
        "vacuum",
        "flywheel",
        "ledger",
        "sail",
        "uruu",
        "cosmos",
        "inject",
        "swap",
        "claim",
        "skynt",
        "horizon",
        "excal",
        "bootstrap",
        "eip",
        "commitment",
        "eip-claim",
        "umbrella",
        "skynt-btc",
        "tetra",
        "wrap",
      ]),
    );
    expect(helmPipelineById("ledger")?.path).toBe("/live-ledger");
    expect(helmPipelineById("uruu")?.path).toBe("/buy/uruu");
    expect(HELM_PIPELINES.every((p) => p.path.startsWith("/"))).toBe(true);
    expect(HELM_PIPELINES.map((p) => p.script.replace(/^npm run /, ""))).toEqual(
      expect.arrayContaining([...HELM_REQUIRED_SCRIPTS]),
    );
  });

  it("parses live feed hints without inventing 137 ETH", () => {
    expect(parseFeedHint("ledger", "live-read", { totals: { nativeUsd: 17.93 } }).value).toBe("$17.93");
    expect(parseFeedHint("horizon", "fail-closed", { honesty: { ownUnredeemedFound: false } }).value).toBe("0 own VAAs");
    expect(parseFeedHint("sail", "fail-closed", { broadcast: "FAIL_CLOSED", blockers: ["operator_l1_empty"] }).value).toBe(
      "operator_l1_empty",
    );
    expect(
      parseFeedHint("skynt-btc", "live-read", {
        kind: "skynt-as-bitcoin",
        bitcoin: { p2pkh: "14UbVkPzUJvWn8NN2Muv42Pvott28rDsV7" },
        probe: { p2pkhSats: 0 },
        witnessLive: { opReturnSkyntTxCount: 0 },
        chains: { closestFamily: "evm-address-shape", liveHits: 0 },
      }).value,
    ).toBe("14UbVkPzUJvWn8NN2Muv42Pvott28rDsV7 · 0 sats · OP_RETURN 0 txs · evm-address-shape · 0 live");
    expect(
      parseFeedHint("tetra", "live-read", {
        kind: "tetra-pow",
        height: 1,
        supply: 100,
        satoshi: { neverSweep: true },
      }).value,
    ).toBe("h1 · 100 EXCAL · not BTC · satoshi attest");
    expect(
      parseFeedHint("wrap", "token-live", {
        kind: "wrap-live",
        weth: { live: true },
        uruu: { custodyWrapLive: false },
      }).value,
    ).toBe("WETH live · URUU wrap not live");
  });
});
