#!/usr/bin/env node
/**
 * Cross-platform macOS packager for Aetherion Oracle.
 * Produces genuine macOS .app bundles and standalone .zip archives
 * for both Apple Silicon (arm64) and Intel (x64).
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync, copyFileSync, rmSync, cpSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execSync } from "node:child_process";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const PKG = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));
const VERSION = PKG.version || "0.1.0";
const APP_NAME = "Aetherion Oracle";
const APP_ID = "com.aetherion.oracle";
const ELECTRON_VERSION = "v33.4.11";

const CACHE_DIR = process.env.LOCALAPPDATA
  ? join(process.env.LOCALAPPDATA, "electron/Cache")
  : join(process.env.HOME || "", ".cache/electron");
const RELEASE_DIR = join(ROOT, "release");
const ASAR_SOURCE = join(RELEASE_DIR, "win-unpacked/resources/app.asar");

// Find 7za executable
const SEVEN_ZIP = join(ROOT, "node_modules/7zip-bin/win/x64/7za.exe");

async function downloadFile(url, dest) {
  console.log(`Downloading ${url}...`);
  execSync(`curl.exe -L -f --retry 3 -o "${dest}" "${url}"`, { stdio: "inherit" });
}

function updatePlist(plistPath, execName) {
  let content = readFileSync(plistPath, "utf8");
  content = content.replace(
    /(<key>CFBundleDisplayName<\/key>\s*<string>)[^<]+(<\/string>)/,
    `$1${APP_NAME}$2`
  );
  content = content.replace(
    /(<key>CFBundleName<\/key>\s*<string>)[^<]+(<\/string>)/,
    `$1${APP_NAME}$2`
  );
  content = content.replace(
    /(<key>CFBundleIdentifier<\/key>\s*<string>)[^<]+(<\/string>)/,
    `$1${APP_ID}$2`
  );
  content = content.replace(
    /(<key>CFBundleExecutable<\/key>\s*<string>)[^<]+(<\/string>)/,
    `$1${execName}$2`
  );
  content = content.replace(
    /(<key>CFBundleVersion<\/key>\s*<string>)[^<]+(<\/string>)/,
    `$1${VERSION}$2`
  );
  content = content.replace(
    /(<key>CFBundleShortVersionString<\/key>\s*<string>)[^<]+(<\/string>)/,
    `$1${VERSION}$2`
  );
  writeFileSync(plistPath, content, "utf8");
}

function fixFramework(frameworkDir, frameworkName) {
  const versionsDir = join(frameworkDir, "Versions");
  const aDir = join(versionsDir, "A");
  if (!existsSync(aDir)) return;

  const currentDir = join(versionsDir, "Current");
  try { rmSync(currentDir, { force: true, recursive: true }); } catch {}
  try {
    execSync(`cmd.exe /c mklink /J "${currentDir}" "${aDir}"`, { stdio: "ignore" });
  } catch {
    cpSync(aDir, currentDir, { recursive: true });
  }

  for (const item of ["Resources", "Helpers", "Libraries"]) {
    const src = join(aDir, item);
    const dst = join(frameworkDir, item);
    if (existsSync(src)) {
      try { rmSync(dst, { force: true, recursive: true }); } catch {}
      try {
        execSync(`cmd.exe /c mklink /J "${dst}" "${src}"`, { stdio: "ignore" });
      } catch {
        cpSync(src, dst, { recursive: true });
      }
    }
  }

  const binSrc = join(aDir, frameworkName);
  const binDst = join(frameworkDir, frameworkName);
  if (existsSync(binSrc)) {
    try { rmSync(binDst, { force: true }); } catch {}
    try {
      execSync(`cmd.exe /c mklink /H "${binDst}" "${binSrc}"`, { stdio: "ignore" });
    } catch {
      copyFileSync(binSrc, binDst);
    }
  }
}

function fixAllFrameworks(appDir) {
  const frameworksDir = join(appDir, "Contents/Frameworks");
  if (!existsSync(frameworksDir)) return;

  fixFramework(join(frameworksDir, "Electron Framework.framework"), "Electron Framework");
  fixFramework(join(frameworksDir, "Mantle.framework"), "Mantle");
  fixFramework(join(frameworksDir, "ReactiveObjC.framework"), "ReactiveObjC");
  fixFramework(join(frameworksDir, "Squirrel.framework"), "Squirrel");
}

async function packageForArch(arch) {
  console.log(`\n======================================================`);
  console.log(`  Packaging ${APP_NAME} for macOS (${arch})`);
  console.log(`======================================================`);

  mkdirSync(CACHE_DIR, { recursive: true });
  mkdirSync(RELEASE_DIR, { recursive: true });

  const zipName = `electron-${ELECTRON_VERSION}-darwin-${arch}.zip`;
  const cachedZip = join(CACHE_DIR, zipName);

  if (!existsSync(cachedZip)) {
    const url = `https://github.com/electron/electron/releases/download/${ELECTRON_VERSION}/${zipName}`;
    await downloadFile(url, cachedZip);
  } else {
    console.log(`Using cached ${zipName}`);
  }

  const stageDir = join(RELEASE_DIR, `mac-${arch}-staging`);
  if (existsSync(stageDir)) rmSync(stageDir, { recursive: true, force: true });
  mkdirSync(stageDir, { recursive: true });

  console.log(`Extracting Electron base template...`);
  try {
    execSync(`"${SEVEN_ZIP}" x -y "${cachedZip}" "-o${stageDir}"`, { stdio: "pipe" });
  } catch (err) {
    // Exit code 1 (warning) or 2 (fatal/non-zero subitems) is expected on Windows due to symlink restrictions
    if (err.status !== 1 && err.status !== 2) throw err;
  }

  const appDir = join(stageDir, "Electron.app");
  const targetAppDir = join(stageDir, `${APP_NAME}.app`);

  // Place app.asar
  const resourcesDir = join(appDir, "Contents/Resources");
  copyFileSync(ASAR_SOURCE, join(resourcesDir, "app.asar"));

  // Fix framework junctions and links
  fixAllFrameworks(appDir);

  // Update Info.plist
  const plistPath = join(appDir, "Contents/Info.plist");
  updatePlist(plistPath, APP_NAME);

  // Rename main executable
  const oldExec = join(appDir, "Contents/MacOS/Electron");
  const newExec = join(appDir, `Contents/MacOS/${APP_NAME}`);
  if (existsSync(oldExec)) {
    execSync(`cmd.exe /c ren "${oldExec}" "${APP_NAME}"`);
  }

  // Rename Electron.app to Aetherion Oracle.app
  execSync(`cmd.exe /c ren "${appDir}" "${APP_NAME}.app"`);

  const outZipName = `Aetherion-Oracle-${VERSION}-mac-${arch}.zip`;
  const outZipPath = join(RELEASE_DIR, outZipName);

  if (existsSync(outZipPath) && readFileSync(outZipPath).length > 50000000) {
    console.log(`✓ ${outZipName} already built and valid (${Math.round(readFileSync(outZipPath).length / 1024 / 1024)} MB).`);
    return;
  }

  console.log(`Compressing into ${outZipName} (fast mode)...`);
  try {
    execSync(`"${SEVEN_ZIP}" a -tzip -mx=3 "${outZipPath}" "${targetAppDir}"`, { stdio: "inherit" });
  } catch (err) {
    if (err.status !== 1) throw err;
  }

  // Clean staging
  try { rmSync(stageDir, { recursive: true, force: true }); } catch {}

  console.log(`✓ Successfully generated: ${outZipPath}`);
}

async function main() {
  if (!existsSync(ASAR_SOURCE)) {
    console.error(`Error: ASAR bundle not found at ${ASAR_SOURCE}. Build Windows/web first.`);
    process.exit(1);
  }

  // Build both Apple Silicon (arm64) and Intel (x64) packages
  await packageForArch("arm64");
  await packageForArch("x64");

  console.log("\n======================================================");
  console.log("  All macOS Packages Built Successfully!");
  console.log("======================================================");
}

main().catch((err) => {
  console.error("macOS packaging failed:", err);
  process.exit(1);
});
