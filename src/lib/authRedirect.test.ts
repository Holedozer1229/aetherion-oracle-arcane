import { describe, expect, it } from "vitest";
import {
  AUTH_CALLBACK_PATH,
  authCallbackUrl,
  authRedirectOrigin,
  useNativeGoogleOAuth,
} from "./authRedirect";

describe("authRedirect", () => {
  it("forces www when origin is the apex domain", () => {
    expect(authRedirectOrigin("https://excaliburcrypto.com")).toBe("https://www.excaliburcrypto.com");
    expect(authRedirectOrigin("https://www.excaliburcrypto.com")).toBe("https://www.excaliburcrypto.com");
  });

  it("builds the dedicated callback URL", () => {
    expect(authCallbackUrl("https://excaliburcrypto.com")).toBe(
      `https://www.excaliburcrypto.com${AUTH_CALLBACK_PATH}`,
    );
  });

  it("uses native Supabase Google on production and localhost", () => {
    expect(useNativeGoogleOAuth("www.excaliburcrypto.com")).toBe(true);
    expect(useNativeGoogleOAuth("excaliburcrypto.com")).toBe(true);
    expect(useNativeGoogleOAuth("localhost")).toBe(true);
  });

  it("allows Lovable Cloud OAuth only on Lovable preview hosts", () => {
    expect(useNativeGoogleOAuth("id-preview--abc.lovable.app")).toBe(false);
    expect(useNativeGoogleOAuth("abc.lovableproject.com")).toBe(false);
  });
});
