import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  runUnityFieldCryptoNegativeLab,
  runUnityFieldOps,
} from "./unityFieldCryptoNegative";
import {
  buildUnityFieldHardenedReceipt,
  buildHardenedBundleHash,
  verifyUnityFieldHardenedReceipt,
} from "./unityFieldHardenedReceipt";
import type { UnityFieldReceipt } from "./unityFieldReceipt";

describe("unityFieldCryptoNegative", () => {
  it("passes all checks after unity field ops", async () => {
    const r = await runUnityFieldCryptoNegativeLab();
    expect(r.verdict).toBe("NEGATIVE");
    expect(r.allPass).toBe(true);
    expect(r.checks.some((c) => c.id === "eth-eip191-sign-verify" && c.pass)).toBe(true);
    expect(r.checks.some((c) => c.id === "btc-1G-equals-G" && c.pass)).toBe(true);
  });

  it("unity ops produce expected seal at anchor", () => {
    const ops = runUnityFieldOps({ x: 1, v: 0, u: 0 });
    expect(ops.verification.unityHolds).toBe(true);
    expect(ops.seal).toMatch(/^0x[a-f0-9]{64}$/);
  });
});

describe("unityFieldHardenedReceipt", () => {
  const receipt = JSON.parse(
    readFileSync(join(process.cwd(), "public/treasure/unity-field-receipt.json"), "utf8"),
  ) as UnityFieldReceipt;

  it("builds bundle from inscribed receipt", () => {
    const wallet = "0x0a8Fc6a8115f7f328D7272cC51bBD13FD138aEA5" as const;
    const h = buildUnityFieldHardenedReceipt({ unityReceipt: receipt, wallet });
    expect(h.unity.sealMatchesRecomputed).toBe(true);
    expect(h.bundle.hash).toBe(buildHardenedBundleHash(h.bundle.preimage));
    expect(h.l1.blockNumber).toBe("25900457");
    expect(h.eip191.message).toContain(h.unity.seal.toLowerCase());
  });

  it("verifies unsigned bundle fields", async () => {
    const wallet = "0x0a8Fc6a8115f7f328D7272cC51bBD13FD138aEA5" as const;
    const h = buildUnityFieldHardenedReceipt({ unityReceipt: receipt, wallet });
    const v = await verifyUnityFieldHardenedReceipt(h, wallet);
    expect(v.checks.find((c) => c.id === "unity-seal")?.pass).toBe(true);
    expect(v.checks.find((c) => c.id === "bundle-hash")?.pass).toBe(true);
  });
});
