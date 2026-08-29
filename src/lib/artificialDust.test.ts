import { describe, expect, it } from "vitest";
import { CANONICAL_BOOTY_ETH, ETH_USD_ORACLE, TREASURE_VAULT } from "./pirateTreasureFunding";
import { LAST_VACUUM_NET_WEI, parseWei } from "./engineSelfFund";
import { SKYNT_SOURCE_WALLET as SKYNT_PORTFOLIO_EVM } from "./zkStarknetClaim";
import {
  ARTIFICIAL_CRUMB_COUNT,
  SOLANA_DERIVED_EVM,
  buildArtificialDust,
  forgePhantomLots,
  isOwnDustAddress,
  maybeRepackCrumbs,
  planArtificialScatter,
  pirateMix,
  sumCrumbWei,
} from "./artificialDust";

const STRANGER = "0x1111111111111111111111111111111111111111";

describe("artificialDust mill", () => {
  it("repacks the leftover well into 13 crumbs that still sum to the seed", () => {
    const seed = parseWei(LAST_VACUUM_NET_WEI);
    const crumbs = maybeRepackCrumbs({ seedWei: seed, crumbCount: ARTIFICIAL_CRUMB_COUNT });
    expect(crumbs).toHaveLength(13);
    expect(sumCrumbWei(crumbs)).toBe(seed);
    expect(crumbs.every((c) => c.kind === "repack" && c.countsAsProfit && c.spendable)).toBe(true);
    expect(crumbs.every((c) => isOwnDustAddress(c.destination))).toBe(true);
  });

  it("maybe-mill stays quiet when seed cannot cover fee × crumbs", () => {
    const crumbs = maybeRepackCrumbs({
      seedWei: 1_000n,
      crumbCount: 13,
      feeWei: 100n,
    });
    expect(crumbs).toEqual([]);
  });

  it("does not multiply the well by forging more crumbs", () => {
    const seed = parseWei(LAST_VACUUM_NET_WEI);
    const few = maybeRepackCrumbs({ seedWei: seed, crumbCount: 3 });
    const many = maybeRepackCrumbs({ seedWei: seed, crumbCount: 13 });
    expect(sumCrumbWei(few)).toBe(seed);
    expect(sumCrumbWei(many)).toBe(seed);
  });

  it("never counts phantom maybe-lots as extractable profit", () => {
    const phantom = forgePhantomLots({ count: 7 });
    expect(phantom).toHaveLength(7);
    expect(phantom.every((c) => c.kind === "phantom" && !c.spendable && !c.countsAsProfit)).toBe(true);
    const report = buildArtificialDust({ seedWei: LAST_VACUUM_NET_WEI, phantomCount: 7 });
    expect(report.extractableWei).toBe(LAST_VACUUM_NET_WEI);
    expect(sumCrumbWei(report.phantom)).toBe(parseWei(report.phantomWei));
    expect(parseWei(report.phantomWei)).toBeGreaterThan(0n);
    expect(report.honesty.phantomNeverExtractable).toBe(true);
    expect(report.honesty.usdPerDayAfterSweep).toBe(0);
    expect(report.extractableUsd).toBeCloseTo((Number(LAST_VACUUM_NET_WEI) / 1e18) * ETH_USD_ORACLE, 2);
  });

  it("does not mint 137 ETH and refuses stranger scatter", () => {
    const report = buildArtificialDust({ seedWei: LAST_VACUUM_NET_WEI });
    expect(report.honesty.doesNotMintCanonicalBooty).toBe(true);
    expect(report.honesty.canonicalBootyEth).toBe(CANONICAL_BOOTY_ETH);
    expect(parseWei(report.extractableWei)).toBeLessThan(10n ** 17n);

    const bad = planArtificialScatter({
      live: true,
      signerAddress: TREASURE_VAULT,
      crumbs: [
        {
          id: "nope",
          kind: "repack",
          index: 1,
          wei: "1",
          eth: 0,
          usd: 0,
          spendable: true,
          countsAsProfit: true,
          destination: STRANGER,
        },
      ],
    });
    expect(bad.action).toBe("skip");
    expect(bad.blocker).toBe("stranger_destination");
  });

  it("fail-closes live scatter without an own signer", () => {
    const crumbs = maybeRepackCrumbs({ seedWei: parseWei(LAST_VACUUM_NET_WEI) });
    expect(planArtificialScatter({ live: false, crumbs }).blocker).toBe("dry_run_default");
    expect(planArtificialScatter({ live: true, crumbs, signerAddress: STRANGER }).blocker).toBe(
      "signer_missing_or_not_own",
    );
    expect(
      planArtificialScatter({ live: true, crumbs, signerAddress: SKYNT_PORTFOLIO_EVM }).executable,
    ).toBe(true);
    expect(isOwnDustAddress(SOLANA_DERIVED_EVM)).toBe(true);
  });

  it("pirate mix is deterministic for maybe-lots", () => {
    expect(pirateMix("maybe-pirate-dust-v1", 0)).toBe(pirateMix("maybe-pirate-dust-v1", 0));
    expect(pirateMix("maybe-pirate-dust-v1", 0)).not.toBe(pirateMix("maybe-pirate-dust-v1", 1));
  });
});
