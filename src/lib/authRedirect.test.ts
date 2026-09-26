import { describe, expect, it } from "vitest";
import {
  AUTH_CALLBACK_PATH,
  authCallbackUrl,
  authRedirectOrigin,
  useNativeGoogleOAuth,
} from "./authRedirect";

describe("authRedirect", () => {
  it("keeps redirectTo same-origin as the running app (no apex->www rewrite)", () => {
    // Production serves the apex; www 302-folds DOWN to apex. Rewriting the
    // callback host to www bounced the OAuth round-trip cross-host and broke
    // PKCE (verifier lives in the originating host's storage).
    expect(authRedirectOrigin("https://aetherion-oracle.com")).toBe("https://aetherion-oracle.com");
    expect(authRedirectOrigin("https://www.aetherion-oracle.com")).toBe("https://www.aetherion-oracle.com");
    expect(authRedirectOrigin("https://www.excaliburcrypto.com")).toBe("https://www.excaliburcrypto.com");
    expect(authRedirectOrigin("http://localhost:5173")).toBe("http://localhost:5173");
  });

  it("builds the dedicated callback URL on the same origin", () => {
    expect(authCallbackUrl("https://aetherion-oracle.com")).toBe(
      `https://aetherion-oracle.com${AUTH_CALLBACK_PATH}`,
    );
  });

  it("uses native Supabase Google on production and localhost", () => {
    expect(useNativeGoogleOAuth("aetherion-oracle.com")).toBe(true);
    expect(useNativeGoogleOAuth("www.aetherion-oracle.com")).toBe(true);
    expect(useNativeGoogleOAuth("www.excaliburcrypto.com")).toBe(true);
    expect(useNativeGoogleOAuth("localhost")).toBe(true);
  });

  it("allows Lovable Cloud OAuth only on Lovable preview hosts", () => {
    expect(useNativeGoogleOAuth("id-preview--abc.lovable.app")).toBe(false);
    expect(useNativeGoogleOAuth("abc.lovableproject.com")).toBe(false);
  });
});
