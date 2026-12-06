#!/usr/bin/env node
import { existsSync, readFileSync } from "node:fs";
import { delimiter, join, resolve } from "node:path";
import { spawnSync } from "node:child_process";

const root = process.cwd();
const { version } = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const scriptPath = join(root, "aetherion-oracle.iss");
const unpackedExe = join(root, "release", "win-unpacked", "Aetherion Oracle.exe");

if (process.platform !== "win32") {
  console.error("The Inno Setup installer can only be compiled on Windows.");
  process.exit(1);
}

if (!existsSync(unpackedExe)) {
  console.error(`Electron output not found: ${unpackedExe}. Build the Windows app first.`);
  process.exit(1);
}

const candidates = [
  process.env.ISCC_PATH,
  ...[process.env["ProgramFiles(x86)"], process.env.ProgramFiles]
    .filter(Boolean)
    .flatMap((base) => [
      join(base, "Inno Setup 7", "ISCC.exe"),
      join(base, "Inno Setup 6", "ISCC.exe"),
    ]),
  ...String(process.env.PATH ?? "")
    .split(delimiter)
    .map((directory) => join(directory, "ISCC.exe")),
].filter(Boolean);

const compiler = candidates.find((candidate) => existsSync(candidate));
if (!compiler) {
  console.error("Inno Setup Compiler not found. Install Inno Setup 6/7 or set ISCC_PATH.");
  process.exit(1);
}

const result = spawnSync(
  resolve(compiler),
  [`--define=InstallerVersion=${version}`, scriptPath],
  { cwd: root, stdio: "inherit" },
);

if (result.error) throw result.error;
if (result.status !== 0) process.exit(result.status ?? 1);

const installerPath = join(root, "release", `Aetherion-Oracle-InnoSetup-${version}.exe`);
if (!existsSync(installerPath)) {
  console.error(`Inno Setup completed without producing ${installerPath}`);
  process.exit(1);
}

console.log(`Built ${installerPath}`);