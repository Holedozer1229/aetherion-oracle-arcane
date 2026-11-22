import { describe, it, expect } from "vitest";
import { parseEther, formatEther } from "viem";
import {
  calculateDutchAuctionPrice,
  calculateUnderwriterYield,
  generateZkClaimBondDraft,
  buildZkClaimBondArtifact,
  DEFAULT_START_PRICE_WEI,
  DEFAULT_FLOOR_PRICE_WEI,
  CANONICAL_BOOTY_WEI,
  CANONICAL_LOCK_COMMITMENT,
  CANONICAL_TRACE_ROOT,
  CANONICAL_CLAIM_NONCE,
  ZK_CLAIM_BOND_AUCTION_KIND,
} from "./zkClaimBondAuction";
import { UNIFIED_STATE_SIG } from "../skyntProvenance";
import { skyntPublicInputBinding } from "./starknetClaimEvidence";

describe("zkClaimBondAuction", () => {
  const startTime = 1000000;
  const duration = 10000; // 10,000 seconds
  const startWei = parseEther("137.190325");
  const floorWei = parseEther("100.0");

  describe("calculateDutchAuctionPrice", () => {
    it("returns startPrice at t = 0", () => {
      const price = calculateDutchAuctionPrice({
        startPriceWei: startWei,
        floorPriceWei: floorWei,
        auctionStartTime: startTime,
        auctionDurationSeconds: duration,
        currentTime: startTime,
      });
      expect(price).toBe(startWei);
    });

    it("returns floorPrice at or after expiration", () => {
      const priceAtEnd = calculateDutchAuctionPrice({
        startPriceWei: startWei,
        floorPriceWei: floorWei,
        auctionStartTime: startTime,
        auctionDurationSeconds: duration,
        currentTime: startTime + duration,
      });
      expect(priceAtEnd).toBe(floorWei);

      const priceAfter = calculateDutchAuctionPrice({
        startPriceWei: startWei,
        floorPriceWei: floorWei,
        auctionStartTime: startTime,
        auctionDurationSeconds: duration,
        currentTime: startTime + duration + 5000,
      });
      expect(priceAfter).toBe(floorWei);
    });

    it("returns exact linear midpoint price halfway through", () => {
      const halfTime = startTime + duration / 2;
      const priceHalf = calculateDutchAuctionPrice({
        startPriceWei: startWei,
        floorPriceWei: floorWei,
        auctionStartTime: startTime,
        auctionDurationSeconds: duration,
        currentTime: halfTime,
      });
      const expected = startWei - (startWei - floorWei) / 2n;
      expect(priceHalf).toBe(expected);
    });

    it("throws if startPrice < floorPrice", () => {
      expect(() =>
        calculateDutchAuctionPrice({
          startPriceWei: 100n,
          floorPriceWei: 200n,
          auctionStartTime: startTime,
          auctionDurationSeconds: duration,
        })
      ).toThrow("startPriceWei cannot be less than floorPriceWei");
    });
  });

  describe("calculateUnderwriterYield", () => {
    it("calculates correct discount basis points and yield percent", () => {
      const total = parseEther("100");
      const bid = parseEther("80"); // 20% discount
      const { discountBps, yieldPercent } = calculateUnderwriterYield(bid, total);

      expect(discountBps).toBe(2000); // 20.00%
      expect(yieldPercent).toBe(25); // 20/80 = 25% yield
    });

    it("returns 0 when bid is par or above", () => {
      const { discountBps, yieldPercent } = calculateUnderwriterYield(startWei, startWei);
      expect(discountBps).toBe(0);
      expect(yieldPercent).toBe(0);
    });
  });

  describe("generateZkClaimBondDraft", () => {
    const underwriter = "0x5592CF5822Dea1c7AC79E17DDaBD67B2B095Db2A";

    it("generates local downloadable draft without broadcasting", () => {
      const draft = generateZkClaimBondDraft({
        underwriterAddress: underwriter,
        currentTime: startTime + 5000,
        auctionStartTime: startTime,
        auctionDurationSeconds: duration,
      });

      expect(draft.kind).toBe("zk-claim-bond-draft");
      expect(draft.status).toBe("DRAFT_LOCAL");
      expect(draft.isBroadcastingSimulated).toBe(false);
      expect(draft.underwriterAddress).toBe(underwriter);
      expect(draft.calldata).toBe("0x8146747d"); // underwriteBond()
      expect(draft.draftId).toContain("draft-zk-bond-");
      expect(draft.notes.length).toBeGreaterThan(0);
    });

    it("fails closed on invalid address", () => {
      expect(() =>
        generateZkClaimBondDraft({
          underwriterAddress: "0xinvalid",
        })
      ).toThrow("Invalid underwriter address");
    });

    it("fails closed if bid is below floor price", () => {
      expect(() =>
        generateZkClaimBondDraft({
          underwriterAddress: underwriter,
          customBidWei: parseEther("10"), // below 109.75 ETH floor
        })
      ).toThrow("below floor price");
    });
  });

  describe("buildZkClaimBondArtifact", () => {
    it("assembles valid artifact bound to canonical public inputs", () => {
      const artifact = buildZkClaimBondArtifact();

      expect(artifact.kind).toBe(ZK_CLAIM_BOND_AUCTION_KIND);
      expect(artifact.spendable).toBe(false);
      expect(artifact.verdict).toBe("AUCTION_ACTIVE");
      expect(artifact.canonicalBootyEth).toBe(137.190325);
      expect(artifact.canonicalBootyWei).toBe(CANONICAL_BOOTY_WEI);

      // Verify public input binding ties all canonical parameters
      const expectedBinding = skyntPublicInputBinding({
        stateSig: UNIFIED_STATE_SIG as `0x${string}`,
        lockCommitment: CANONICAL_LOCK_COMMITMENT,
        bootyWei: CANONICAL_BOOTY_WEI,
        traceRoot: CANONICAL_TRACE_ROOT,
        nonce: CANONICAL_CLAIM_NONCE,
      });

      expect(artifact.publicInputs.publicInputBinding).toBe(expectedBinding);
      expect(artifact.downloadableDraftTemplate.ready).toBe(true);
    });
  });
});
