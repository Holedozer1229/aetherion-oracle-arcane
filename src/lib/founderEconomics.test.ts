import { describe, expect, it, beforeEach, vi } from "vitest";
import {
  FOUNDER_ECONOMICS,
  founderAuthHref,
  founderPitch,
  postAuthDestination,
  rememberFounderCheckoutIntent,
  wantsFounderCheckout,
} from "./founderEconomics";

describe("founderEconomics", () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it("matches Stripe founder-offer coupon economics", () => {
    expect(FOUNDER_ECONOMICS.seatCap).toBe(50);
    expect(FOUNDER_ECONOMICS.firstMonthCents).toBe(599);
    expect(FOUNDER_ECONOMICS.renewCents).toBe(4999);
  });

  it("builds auth deep-links that request checkout", () => {
    expect(founderAuthHref("founder_card")).toContain("checkout=1");
    expect(founderAuthHref("founder_card")).toContain("from=founder_card");
  });

  it("detects founder checkout intent from query", () => {
    expect(wantsFounderCheckout("?from=founder_card&checkout=1")).toBe(true);
    expect(wantsFounderCheckout("?from=overnight_founder")).toBe(true);
    expect(wantsFounderCheckout("?from=home")).toBe(false);
    expect(founderPitch()).toMatch(/\$5\.99/);
    expect(founderPitch()).toMatch(/\$49\.99/);
    expect(founderPitch()).toMatch(/Not L1 ETH/);
  });

  it("persists checkout intent across OAuth and routes post-auth to founder open", () => {
    rememberFounderCheckoutIntent("?from=founder_sticky&checkout=1");
    expect(postAuthDestination()).toBe("/?open=founder");
    expect(postAuthDestination()).toBe("/?open=founder");
  });
});
