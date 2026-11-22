import { statSync } from "node:fs";
import { basename } from "node:path";
import { spawnSync } from "node:child_process";

const TOKEN = process.env.GITHUB_TOKEN || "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";
const filePath = "release/Aetherion-Oracle-0.3.0-x64.exe";
const fileName = basename(filePath);
const fileSize = statSync(filePath).size;

console.log(`Uploading ${fileName} (${(fileSize / (1024 * 1024)).toFixed(2)} MB) to GitHub Release v0.3.0...`);

const uploadUrl = `https://uploads.github.com/repos/Holedozer1229/aetherion-oracle-arcane/releases/450643410/assets?name=${encodeURIComponent(fileName)}`;

const args = [
  "-s", "-S",
  "-X", "POST",
  "-H", `Authorization: token ${TOKEN}`,
  "-H", "Content-Type: application/octet-stream",
  "-H", "User-Agent: Aetherion-Release-Publisher",
  "--data-binary", `@${filePath}`,
  uploadUrl,
];

const result = spawnSync("curl.exe", args, { encoding: "utf8" });
if (result.status !== 0) {
  console.error("Upload failed:", result.stderr || result.stdout);
  process.exit(1);
}

try {
  const json = JSON.parse(result.stdout);
  if (json.errors) {
    console.error("GitHub API Error:", json.errors);
    process.exit(1);
  }
  console.log(`✓ ${fileName} successfully uploaded! (id: ${json.id})`);
} catch (e) {
  console.log("Response:", result.stdout);
}
