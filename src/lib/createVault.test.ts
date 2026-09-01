import { describe, expect, it } from "vitest";
import { generatePrivateKey } from "viem/accounts";
import { createVault, writeVaultEnv } from "./createVault";
import {
  addressFromPrivateKey,
  buildVaultRegistry,
  maskPrivateKey,
  resolveActiveVaultAddress,
  VAULT_REGISTRY_PATH,
} from "./vaultRegistry";
import { LEGACY_TREASURE_VAULT } from "./pirateTreasureFunding";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

describe("vaultRegistry", () => {
  it("masks private keys for safe display", () => {
    const pk = "0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef";
    expect(maskPrivateKey(pk)).toBe("0x1234…cdef");
  });

  it("derives address from private key", () => {
    const pk = generatePrivateKey();
    const addr = addressFromPrivateKey(pk);
    expect(addr).toMatch(/^0x[a-fA-F0-9]{40}$/);
  });

  it("resolves active vault from VAULT_EOA env", () => {
    const custom = "0x1111111111111111111111111111111111111111";
    expect(resolveActiveVaultAddress({ VAULT_EOA: custom })).toBe(custom);
  });

  it("falls back to legacy vault when no env key", () => {
    expect(resolveActiveVaultAddress({})).toBe(LEGACY_TREASURE_VAULT);
  });

  it("builds registry with legacy and active entries", () => {
    const active = "0x2222222222222222222222222222222222222222" as `0x${string}`;
    const reg = buildVaultRegistry({ activeAddress: active, activeKeyHint: "0xabcd…ef01" });
    expect(reg.kind).toBe("vault-registry");
    expect(reg.legacy.address).toBe(LEGACY_TREASURE_VAULT);
    expect(reg.active.address).toBe(active);
    expect(reg.honesty.legacyDustUnreachableWithoutKey).toBe(true);
    expect(reg.active.keyHint).toBe("0xabcd…ef01");
  });

  it("documents registry artifact path", () => {
    expect(VAULT_REGISTRY_PATH).toBe("/treasure/vault-registry.json");
  });
});

describe("createVault", () => {
  it("generates vault and writes env + registry (mock key)", () => {
    const root = mkdtempSync(join(tmpdir(), "vault-test-"));
    const fixedPk = generatePrivateKey();
    try {
      const result = createVault({
        root,
        generateKey: () => fixedPk,
        writeEnv: true,
        writeRegistry: true,
      });
      expect(result.address).toBe(addressFromPrivateKey(fixedPk));
      expect(result.maskedKey).toBe(maskPrivateKey(fixedPk));
      expect(result.envUpdated).toBe(true);

      const envText = readFileSync(join(root, ".env"), "utf8");
      expect(envText).toContain("TREASURE_BRIDGE_PRIVATE_KEY=");
      expect(envText).toContain(`VAULT_EOA=${result.address}`);
      expect(envText).toContain(fixedPk);

      const registry = JSON.parse(readFileSync(join(root, "public/treasure/vault-registry.json"), "utf8"));
      expect(registry.active.address).toBe(result.address);
      expect(JSON.stringify(registry)).not.toContain(fixedPk);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("upserts env keys without duplicating", () => {
    const root = mkdtempSync(join(tmpdir(), "vault-env-"));
    const pk = generatePrivateKey();
    const addr = addressFromPrivateKey(pk);
    try {
      writeFileSync(join(root, ".env"), "VITE_FOO=bar\nTREASURE_BRIDGE_PRIVATE_KEY=0xold\n");
      writeVaultEnv(root, pk, addr);
      const text = readFileSync(join(root, ".env"), "utf8");
      expect(text).toContain("VITE_FOO=bar");
      expect(text).toContain(`TREASURE_BRIDGE_PRIVATE_KEY=${pk}`);
      expect(text).not.toContain("0xold");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
