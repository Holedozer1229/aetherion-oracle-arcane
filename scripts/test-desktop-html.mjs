import { chromium } from "playwright";
import path from "path";

async function main() {
  const browser = await chromium.launch({
    headless: true,
    args: ["--allow-file-access-from-files"]
  });
  const context = await browser.newContext();
  const page = await context.newPage();

  page.on("console", (msg) => console.log(`[BROWSER CONSOLE ${msg.type()}]:`, msg.text()));
  page.on("pageerror", (err) => console.error(`[PAGE ERROR]:`, err.message));
  page.on("requestfailed", (req) => console.error(`[REQUEST FAILED]: ${req.url()} - ${req.failure()?.errorText}`));

  const indexPath = path.resolve("dist/index.html");
  const fileUrl = `file://${indexPath.replace(/\\/g, "/")}`;
  console.log(`Navigating to ${fileUrl}...`);

  await page.goto(fileUrl, { waitUntil: "networkidle" });
  await page.waitForTimeout(2000);

  const title = await page.title();
  const url = page.url();
  const text = await page.innerText("body");

  console.log("\n=== RESULT ===");
  console.log("Current URL:", url);
  console.log("Page Title:", title);
  console.log("Body preview (first 400 chars):");
  console.log(text.slice(0, 400));
  console.log("==============\n");

  if (text.includes("SIGNAL_LOST") || text.includes("404")) {
    console.error("FAIL: 404 SIGNAL_LOST screen detected!");
    process.exitCode = 1;
  } else {
    console.log("SUCCESS: 404 screen NOT present!");
  }

  await browser.close();
}

main().catch(console.error);
