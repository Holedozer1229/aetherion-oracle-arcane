#!/usr/bin/env node
/**
 * Cross-platform Mobile Packager for Aetherion Oracle
 * Packages native Android and iOS Capacitor projects into distribution archives.
 */

import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execSync } from "node:child_process";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const PKG = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));
const VERSION = PKG.version || "0.2.0";
const RELEASE_DIR = join(ROOT, "release");
const SEVEN_ZIP = join(ROOT, "node_modules/7zip-bin/win/x64/7za.exe");

mkdirSync(RELEASE_DIR, { recursive: true });

console.log("======================================================");
console.log(`  Packaging Aetherion Oracle Mobile Platforms (v${VERSION})`);
console.log("======================================================");

// 1. Android
const androidDir = join(ROOT, "android");
const androidZip = join(RELEASE_DIR, `Aetherion-Oracle-${VERSION}-android.zip`);
if (existsSync(androidDir)) {
  console.log(`Archiving Android native package into ${androidZip}...`);
  try {
    execSync(`"${SEVEN_ZIP}" a -tzip -mx=3 "${androidZip}" "${androidDir}"`, { stdio: "inherit" });
    console.log(`✓ Android package generated: ${androidZip}`);
  } catch (err) {
    if (err.status !== 1) console.error("Android packaging error:", err);
  }
}

// 2. iOS
const iosDir = join(ROOT, "ios");
const iosZip = join(RELEASE_DIR, `Aetherion-Oracle-${VERSION}-ios.zip`);
if (existsSync(iosDir)) {
  console.log(`Archiving iOS native package into ${iosZip}...`);
  try {
    execSync(`"${SEVEN_ZIP}" a -tzip -mx=3 "${iosZip}" "${iosDir}"`, { stdio: "inherit" });
    console.log(`✓ iOS package generated: ${iosZip}`);
  } catch (err) {
    if (err.status !== 1) console.error("iOS packaging error:", err);
  }
}

console.log("Mobile distribution packaging complete.");
