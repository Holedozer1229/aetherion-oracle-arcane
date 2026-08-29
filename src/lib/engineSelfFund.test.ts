import { describe, expect, it } from "vitest";
import { ETH_USD_ORACLE, MAINNET_MIN_PROGRAM_SOL } from "./pirateTreasureFunding";
import {
  ENGINE_GAS,
  LAST_VACUUM_NET_WEI,
  engineSelfFundPerDay,
  ethToUsd,
  opsFundedByPile,
  parseWei,
  roundUsd,
  weiToEth,
} from "./engineSelfFund";

const PILE = LAST_VACUUM_NET_WEI;
const EXACT_045_GWEI = 45_000_000n; // 0.045 gwei

describe("engineSelfFund USD conversion", () => {
  it("prices the last dry-run at $17.81 using ETH_USD_ORACLE", () => {
    expect(ETH_USD_ORACLE).toBe(2500);
    const eth = weiToEth(parseWei(PILE));
    expect(eth).toBeCloseTo(0.007123148111589634, 12);
    const usd = ethToUsd(eth, ETH_USD_ORACLE);
    expect(usd).toBeCloseTo(17.807870278974085, 8);
    expect(roundUsd(usd)).toBe(17.81);
    const report = engineSelfFundPerDay({ netWei: PILE, ethUsd: ETH_USD_ORACLE });
    expect(report.usdPerDryRun).toBe(17.81);
    expect(report.honest.usdOnce).toBe(17.81);
  });

  it("does not invent 137 ETH or treat cycles as a wage", () => {
    const once = engineSelfFundPerDay({ netWei: PILE, dryRunCycles: 1 });
    const many = engineSelfFundPerDay({ netWei: PILE, dryRunCycles: 12 });
    expect(many.usdPerDryRun).toBe(once.usdPerDryRun);
    expect(many.honest.usdOnce).toBe(once.honest.usdOnce);
    expect(many.pileWei).toBe(once.pileWei);
    expect(many.sameWell).toBe(true);
    expect(many.dryRunCyclesObserved).toBe(12);
    expect(many.scale.transfersFunded).toBe(once.scale.transfersFunded);
    expect(many.cannotFund.ghostGalleonEth).toBeGreaterThan(100);
  });
});

describe("engineSelfFundPerDay honest vs hypothetical", () => {
  it("honest daily self-fund is $0 after the one-shot sweep", () => {
    const r = engineSelfFundPerDay({ netWei: PILE, intervalMs: 60_000 });
    expect(r.stock).toBe(true);
    expect(r.honest.nature).toBe("one-shot-stock");
    expect(r.honest.usdPerDayAfterSweep).toBe(0);
    expect(r.honest.usdPerHourAfterSweep).toBe(0);
    expect(r.honest.opsPerDayAfterSweep).toBe(0);
    expect(r.honest.note).toMatch(/one-shot|empty/i);
  });

  it("labels recurring $/day as hypothetical, not a promised APY", () => {
    const r = engineSelfFundPerDay({ netWei: PILE, intervalMs: 60_000 });
    expect(r.hypotheticalIfRecurring.labeled).toBe("hypothetical");
    expect(r.hypotheticalIfRecurring.cyclesPerDay).toBe(1440);
    expect(r.hypotheticalIfRecurring.usdPerDay).toBe(roundUsd(17.807870278974085 * 1440));
    expect(r.hypotheticalIfRecurring.usdPerDayIf60sWatch).toBe(r.hypotheticalIfRecurring.usdPerDay);
    expect(r.hypotheticalIfRecurring.note).toMatch(/hypothetical/i);
    expect(r.hypotheticalIfRecurring.note).toMatch(/not a promised APY/i);
    const fiveMin = engineSelfFundPerDay({ netWei: PILE, intervalMs: 300_000 });
    expect(fiveMin.hypotheticalIfRecurring.cyclesPerDay).toBe(288);
    expect(fiveMin.hypotheticalIfRecurring.usdPerDayIf60sWatch).toBe(r.hypotheticalIfRecurring.usdPerDay);
    expect(fiveMin.hypotheticalIfRecurring.usdPerDay).toBeLessThan(fiveMin.hypotheticalIfRecurring.usdPerDayIf60sWatch);
  });

  it("zero or invalid pile funds nothing", () => {
    for (const netWei of ["0", "", "nope", -1n] as const) {
      const r = engineSelfFundPerDay({ netWei });
      expect(r.usdPerDryRun).toBe(0);
      expect(r.scale.transfersFunded).toBe(0);
      expect(r.scale.deploysFunded).toBe(0);
      expect(r.honest.usdPerDayAfterSweep).toBe(0);
    }
  });
});

describe("engineSelfFund scale — ops this pile funds at live gas", () => {
  it("divides the stock by 0.045 gwei transfer / claim / deploy / withdraw+finalize", () => {
    const r = engineSelfFundPerDay({
      netWei: PILE,
      l1WeiPerGas: EXACT_045_GWEI,
      zkWeiPerGas: EXACT_045_GWEI,
      gasSource: "live",
    });
    const pile = parseWei(PILE);
    expect(r.scale.transfersFunded).toBe(opsFundedByPile(pile, EXACT_045_GWEI * ENGINE_GAS.l1Transfer));
    expect(r.scale.claimsFunded).toBe(opsFundedByPile(pile, EXACT_045_GWEI * ENGINE_GAS.l1Claim));
    expect(r.scale.deploysFunded).toBe(opsFundedByPile(pile, EXACT_045_GWEI * ENGINE_GAS.l1Deploy));
    expect(r.scale.withdrawPlusFinalizeFunded).toBe(
      opsFundedByPile(
        pile,
        EXACT_045_GWEI * ENGINE_GAS.zkWithdraw + EXACT_045_GWEI * ENGINE_GAS.zkWithdrawL1Finalize,
      ),
    );
    expect(r.scale.transfersFunded).toBe(7537);
    expect(r.scale.claimsFunded).toBe(879);
    expect(r.scale.deploysFunded).toBe(131);
    expect(r.scale.withdrawPlusFinalizeFunded).toBe(395);
    expect(r.liveGas.l1Gwei).toBeCloseTo(0.045, 6);
    expect(ENGINE_GAS.l1Transfer).toBe(21_000n);
    expect(ENGINE_GAS.l1Claim).toBe(180_000n);
    expect(ENGINE_GAS.l1Deploy).toBe(1_200_000n);
    expect(ENGINE_GAS.zkWithdraw).toBe(250_000n);
    expect(ENGINE_GAS.zkWithdrawL1Finalize).toBe(150_000n);
  });

  it("cannot fund 137 ETH or a Solana deploy", () => {
    const r = engineSelfFundPerDay({ netWei: PILE });
    expect(r.cannotFund.solanaDeployMinSol).toBe(MAINNET_MIN_PROGRAM_SOL);
    expect(r.cannotFund.solanaDeployMinUsd).toBe(750);
    expect(r.cannotFund.pileUsd).toBe(17.81);
    expect(r.cannotFund.pileUsd).toBeLessThan(r.cannotFund.solanaDeployMinUsd);
    expect(r.cannotFund.reasons.join(" ")).toMatch(/137/);
    expect(r.cannotFund.reasons.join(" ")).toMatch(/Solana/);
    expect(r.spendability.operatorL1Eth).toBe(0);
    expect(r.spendability.requiresVaultKeyOrL1Gas).toBe(true);
  });
});
