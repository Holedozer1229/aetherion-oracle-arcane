import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { loadProjectEnv } from "./loadEnv.ts";

describe("loadProjectEnv", () => {
  let dir: string;
  const origPk = process.env.TREASURE_BRIDGE_PRIVATE_KEY;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "load-env-"));
  });

  afterEach(() => {
    if (origPk === undefined) delete process.env.TREASURE_BRIDGE_PRIVATE_KEY;
    else process.env.TREASURE_BRIDGE_PRIVATE_KEY = origPk;
    rmSync(dir, { recursive: true, force: true });
  });

  it("does not override existing env vars", () => {
    writeFileSync(join(dir, ".env"), "TREASURE_BRIDGE_PRIVATE_KEY=0xabc\n");
    process.env.TREASURE_BRIDGE_PRIVATE_KEY = "0xexisting";
    loadProjectEnv(dir);
    expect(process.env.TREASURE_BRIDGE_PRIVATE_KEY).toBe("0xexisting");
  });

  it("loads unset vars from .env", () => {
    writeFileSync(join(dir, ".env"), "TREASURE_BRIDGE_PRIVATE_KEY=0xfromfile\n");
    delete process.env.TREASURE_BRIDGE_PRIVATE_KEY;
    const { files } = loadProjectEnv(dir);
    expect(files.length).toBe(1);
    expect(process.env.TREASURE_BRIDGE_PRIVATE_KEY).toBe("0xfromfile");
  });
});
