import { describe, expect, it } from "vitest";
import { assertNoSecretFields, redactSecretFields, toPublicWalletBinding } from "./walletSecretPolicy";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { scanForSecrets } from "./secretScan";

describe("walletSecretPolicy", () => {
  it("redacts forbidden fields and 64-hex strings", () => {
    const redacted = redactSecretFields({
      stateSig: "0xabc",
      priv: "deadbeef",
      nested: { privateKey: "0x" + "a".repeat(64) },
    }) as Record<string, unknown>;
    expect(redacted.priv).toBe("[REDACTED_SECRET_FIELD]");
    expect((redacted.nested as Record<string, unknown>).privateKey).toBe("[REDACTED_SECRET_FIELD]");
  });

  it("throws on secret fields in wallet binding", () => {
    expect(() =>
      assertNoSecretFields({ skyntLedger: "x", priv: "secret" }),
    ).toThrow(/forbidden field/);
  });

  it("allows public-only binding", () => {
    const b = toPublicWalletBinding({
      skyntLedger: "skynt:abc",
      evmPortfolio: "0x5592CF5822Dea1c7AC79E17DDaBD67B2B095Db2A",
      stateSig: "0x3edc98233f564b97755d305eb899ae481908ed50dec43e71d5399988d5fc79e9",
      balanceEth: 137.190325,
    });
    expect(b.secretsStripped).toBe(true);
  });
});

describe("secretScan", () => {
  it("passes clean src tree (no critical findings)", () => {
    const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
    const result = scanForSecrets(root);
    const critical = result.findings.filter((f) => f.severity === "critical");
    expect(critical).toEqual([]);
  });
});
