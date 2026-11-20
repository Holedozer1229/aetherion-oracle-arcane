/**
 * Publish GitHub Release and upload cross-platform installer binaries.
 */

import { readFileSync, statSync, createReadStream } from "node:fs";
import { join, dirname, basename } from "node:path";
import { fileURLToPath } from "node:url";
import https from "node:https";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const PKG = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));
const VERSION = PKG.version || "0.3.0";
const TAG = `v${VERSION}`;

const REPO_OWNER = "Holedozer1229";
const REPO_NAME = "aetherion-oracle-arcane";
const TOKEN = process.env.GITHUB_TOKEN || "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";

function apiRequest(method, urlStr, body = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const url = new URL(urlStr);
    const options = {
      method,
      hostname: url.hostname,
      path: url.pathname + url.search,
      headers: {
        "User-Agent": "Aetherion-Release-Publisher",
        Authorization: `token ${TOKEN}`,
        Accept: "application/vnd.github.v3+json",
        ...headers,
      },
    };

    const req = https.request(options, (res) => {
      let data = "";
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => {
        try {
          const json = data ? JSON.parse(data) : {};
          if (res.statusCode >= 200 && res.statusCode < 300) {
            resolve(json);
          } else {
            reject(new Error(`HTTP ${res.statusCode}: ${data}`));
          }
        } catch {
          if (res.statusCode >= 200 && res.statusCode < 300) {
            resolve(data);
          } else {
            reject(new Error(`HTTP ${res.statusCode}: ${data}`));
          }
        }
      });
    });

    req.on("error", reject);
    if (body) {
      if (typeof body === "string") req.write(body);
      else req.write(JSON.stringify(body));
    }
    req.end();
  });
}

function uploadAsset(uploadUrlTemplate, filePath) {
  return new Promise((resolve, reject) => {
    const fileName = basename(filePath);
    const fileSize = statSync(filePath).size;
    console.log(`\n==> Uploading ${fileName} (${(fileSize / (1024 * 1024)).toFixed(2)} MB)...`);

    const cleanUrl = uploadUrlTemplate.replace(/\{(\?name,label)?\}$/, "");
    const uploadUrl = new URL(`${cleanUrl}?name=${encodeURIComponent(fileName)}`);

    const options = {
      method: "POST",
      hostname: uploadUrl.hostname,
      path: uploadUrl.pathname + uploadUrl.search,
      headers: {
        "User-Agent": "Aetherion-Release-Publisher",
        Authorization: `token ${TOKEN}`,
        "Content-Type": "application/octet-stream",
        "Content-Length": fileSize,
      },
    };

    const req = https.request(options, (res) => {
      let data = "";
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          console.log(`    ✓ ${fileName} successfully uploaded!`);
          try {
            resolve(JSON.parse(data));
          } catch {
            resolve(data);
          }
        } else {
          console.error(`    ✗ Upload failed (${res.statusCode}): ${data.substring(0, 200)}`);
          reject(new Error(`Upload failed ${res.statusCode}: ${data}`));
        }
      });
    });

    req.on("error", (err) => {
      console.error(`    ✗ Request error on ${fileName}:`, err.message);
      reject(err);
    });

    const fileStream = createReadStream(filePath);
    let uploadedBytes = 0;
    let lastPercent = 0;

    fileStream.on("data", (chunk) => {
      uploadedBytes += chunk.length;
      const percent = Math.floor((uploadedBytes / fileSize) * 100);
      if (percent >= lastPercent + 20 || percent === 100) {
        process.stdout.write(`    [${percent}%] ${(uploadedBytes / (1024 * 1024)).toFixed(1)} / ${(fileSize / (1024 * 1024)).toFixed(1)} MB\r`);
        lastPercent = percent;
      }
    });

    fileStream.pipe(req);
  });
}

async function main() {
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log(`║  PUBLISHING AETHERION ORACLE ${TAG} INSTALLERS TO GITHUB       ║`);
  console.log("╚══════════════════════════════════════════════════════════════╝\n");

  const releaseNotes = `## Aetherion Oracle ${TAG} — Full-Stack Sovereign Release

### 📦 Cross-Platform Installers & Packages
- **Windows Setup Installer**: \`Aetherion-Oracle-Setup-${VERSION}.exe\` (Includes desktop and start menu shortcut with high-resolution Aetherion icon)
- **Windows Portable**: \`Aetherion-Oracle-${VERSION}-x64.exe\` (Standalone zero-dependency executable)
- **macOS Apple Silicon**: \`Aetherion-Oracle-${VERSION}-mac-arm64.zip\` (Native M1/M2/M3/M4 .app bundle)
- **macOS Intel**: \`Aetherion-Oracle-${VERSION}-mac-x64.zip\` (Native x64 .app bundle)
- **Android Package**: \`Aetherion-Oracle-${VERSION}-android.zip\` (Native Android Gradle distribution with full web assets)
- **iOS Package**: \`Aetherion-Oracle-${VERSION}-ios.zip\` (Native Xcode workspace with SPM dependencies)

### 🌟 Revolutionary Highlights
- **Agentic AI Chat & Assembly Studio GUI** (\`/agentic-chat\` & \`/asm-studio\`): Dual-pane ChatGPT/Claude rivaling interface with deep chain-of-thought reasoning and live multi-architecture assembly emulator (\`x86_64\` AVX-512, \`ARM64\` NEON, \`CADUCEUS-QASM\`, \`WASM-SIMD\`).
- **Aetherion Desktop Icon**: 32-bit ARGB multi-resolution mipmap desktop icon from www.aetherion-oracle.com.
- **Enterprise Procurement Portal** (\`/enterprise/portal\`): Stripe corporate invoicing, multi-seat provisioning, and hardware enclave attestation certificate generation.
- **SQLite WAL Enterprise Engine**: Native \`node:sqlite\` Write-Ahead Logging adapter with automatic JSON store migration.
- **Prometheus Telemetry & Grafana Dashboard**: Real-time metrics visualization accompanying the \`/metrics\` endpoint.
`;

  // 1. Check or Create Release
  let release;
  try {
    console.log(`Checking if release ${TAG} exists...`);
    release = await apiRequest("GET", `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/releases/tags/${TAG}`);
    console.log(`Release ${TAG} found (id: ${release.id}).`);
  } catch {
    console.log(`Creating new release for ${TAG}...`);
    release = await apiRequest("POST", `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/releases`, {
      tag_name: TAG,
      target_commitish: "main",
      name: `Aetherion Oracle ${TAG} — Sovereign Cross-Platform Installers`,
      body: releaseNotes,
      draft: false,
      prerelease: false,
    });
    console.log(`✓ Release created successfully! (id: ${release.id})`);
  }

  console.log(`Release URL: ${release.html_url}`);
  console.log(`Upload URL: ${release.upload_url}`);

  // 2. Locate installers in release/
  const artifacts = [
    join(ROOT, `release/Aetherion-Oracle-Setup-${VERSION}.exe`),
    join(ROOT, `release/Aetherion-Oracle-${VERSION}-x64.exe`),
    join(ROOT, `release/Aetherion-Oracle-${VERSION}-android.zip`),
    join(ROOT, `release/Aetherion-Oracle-${VERSION}-ios.zip`),
    join(ROOT, `release/Aetherion-Oracle-${VERSION}-mac-arm64.zip`),
    join(ROOT, `release/Aetherion-Oracle-${VERSION}-mac-x64.zip`),
  ];

  // Check existing assets on release
  const existingAssets = release.assets || [];
  const existingNames = new Set(existingAssets.map((a) => a.name));

  const forceOverwrite = process.argv.includes("--overwrite") || process.argv.includes("--force");

  for (const artifact of artifacts) {
    const fileName = basename(artifact);
    const existing = existingAssets.find((a) => a.name === fileName);
    if (existing) {
      if (forceOverwrite) {
        console.log(`\n• Deleting old release asset ${fileName} (${existing.id}) for overwrite...`);
        try {
          await apiRequest("DELETE", `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/releases/assets/${existing.id}`);
          console.log(`  ✓ Old asset deleted.`);
        } catch (e) {
          console.error(`  ✗ Failed to delete existing asset:`, e.message);
        }
      } else {
        console.log(`\n• Asset ${fileName} already uploaded. Skipping.`);
        continue;
      }
    }

    try {
      await uploadAsset(release.upload_url, artifact);
    } catch (err) {
      console.error(`Failed to upload ${fileName}:`, err.message);
    }
  }

  console.log("\n======================================================");
  console.log("All executable installers published to GitHub Release!");
  console.log(`View online: ${release.html_url}`);
  console.log("======================================================");
}

main().catch((err) => {
  console.error("Release publishing error:", err);
  process.exit(1);
});
