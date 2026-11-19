/**
 * Upload specific release asset to GitHub Release by name.
 */

import { statSync, createReadStream, existsSync } from "node:fs";
import { join, dirname, basename } from "node:path";
import { fileURLToPath } from "node:url";
import https from "node:https";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const REPO_OWNER = "Holedozer1229";
const REPO_NAME = "aetherion-oracle-arcane";
const TOKEN = process.env.GITHUB_TOKEN || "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";

const targetFile = process.argv[2];
if (!targetFile || !existsSync(targetFile)) {
  console.error("Usage: node upload-single-asset.mjs <filePath>");
  process.exit(1);
}

const fileName = basename(targetFile);
const fileSize = statSync(targetFile).size;

async function getRelease() {
  return new Promise((resolve, reject) => {
    const options = {
      method: "GET",
      hostname: "api.github.com",
      path: `/repos/${REPO_OWNER}/${REPO_NAME}/releases/tags/v0.3.0`,
      headers: {
        "User-Agent": "Aetherion-Release-Publisher",
        Authorization: `token ${TOKEN}`,
        Accept: "application/vnd.github.v3+json",
      },
    };
    const req = https.request(options, (res) => {
      let data = "";
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => {
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          reject(e);
        }
      });
    });
    req.on("error", reject);
    req.end();
  });
}

function uploadAsset(uploadUrlTemplate, filePath) {
  return new Promise((resolve, reject) => {
    console.log(`==> Uploading ${fileName} (${(fileSize / (1024 * 1024)).toFixed(2)} MB)...`);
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
          console.log(`✓ ${fileName} successfully uploaded!`);
          resolve();
        } else {
          reject(new Error(`HTTP ${res.statusCode}: ${data}`));
        }
      });
    });

    req.on("error", reject);

    const fileStream = createReadStream(filePath);
    let uploadedBytes = 0;
    let lastPercent = 0;

    fileStream.on("data", (chunk) => {
      uploadedBytes += chunk.length;
      const percent = Math.floor((uploadedBytes / fileSize) * 100);
      if (percent >= lastPercent + 25 || percent === 100) {
        process.stdout.write(`    [${percent}%] ${(uploadedBytes / (1024 * 1024)).toFixed(1)} / ${(fileSize / (1024 * 1024)).toFixed(1)} MB\r`);
        lastPercent = percent;
      }
    });

    fileStream.pipe(req);
  });
}

async function main() {
  const rel = await getRelease();
  const existing = (rel.assets || []).find((a) => a.name === fileName);
  if (existing) {
    console.log(`• Asset ${fileName} already exists on release v0.3.0.`);
    return;
  }
  await uploadAsset(rel.upload_url, targetFile);
}

main().catch((err) => {
  console.error("Upload error:", err.message);
  process.exit(1);
});
