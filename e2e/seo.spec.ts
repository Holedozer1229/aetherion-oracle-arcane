// SEO surface smoke: sitemap, robots, canonicals, meta descriptions.
import { test, expect } from "@playwright/test";

test("robots.txt is served and references sitemap", async ({ request }) => {
  const res = await request.get("/robots.txt");
  expect(res.status()).toBe(200);
  const body = await res.text();
  expect(body).toMatch(/User-agent:\s*\*/i);
  expect(body).toMatch(/Sitemap:\s*https?:\/\/[^\s]+sitemap\.xml/i);
  // Admin & sensitive routes must remain disallowed.
  expect(body).toMatch(/Disallow:\s*\/admin\//);
  expect(body).toMatch(/Disallow:\s*\/debug/);
});

test("sitemap.xml is valid XML and contains key public routes", async ({ request }) => {
  const res = await request.get("/sitemap.xml");
  expect(res.status()).toBe(200);
  const body = await res.text();
  expect(body).toMatch(/<\?xml/);
  expect(body).toMatch(/<urlset/);
  for (const path of ["/", "/tarot", "/tarot/yes-no", "/token/aetx", "/ledger"]) {
    expect(body).toContain(`<loc>https://aetherion-oracle.com${path}</loc>`);
  }
  // Sensitive routes must NOT be indexed.
  for (const path of ["/admin", "/debug", "/reset-password", "/d/", "/claim/tart/"]) {
    expect(body).not.toContain(`<loc>https://aetherion-oracle.com${path}`);
  }
});

const HEAD_ROUTES: Array<{ path: string; titleMatch: RegExp; descMatch?: RegExp }> = [
  { path: "/",              titleMatch: /Aetherion|Oracle/i },
  { path: "/tarot/yes-no",  titleMatch: /Yes|No|Tarot/i, descMatch: /yes|no|maybe|tarot/i },
  { path: "/token/aetx",    titleMatch: /AETX|Aetherion/i },
];

for (const route of HEAD_ROUTES) {
  test(`head metadata is present on ${route.path}`, async ({ page }) => {
    await page.goto(route.path, { waitUntil: "domcontentloaded" });
    await expect(page).toHaveTitle(route.titleMatch);
    // Wait for react-helmet-async to swap in the per-route meta description.
    if (route.descMatch) {
      await expect
        .poll(async () =>
          await page.locator('head meta[name="description"]').first().getAttribute("content") ?? "",
          { timeout: 5_000 },
        )
        .toMatch(route.descMatch);
    }
    const desc = await page.locator('head meta[name="description"]').first().getAttribute("content");
    expect(desc, "meta description present").toBeTruthy();
    expect((desc ?? "").length).toBeLessThanOrEqual(160);
    // Canonical must be present and self-reference the route.
    const canonical = await page.locator('head link[rel="canonical"]').first().getAttribute("href");
    expect(canonical, "canonical present").toBeTruthy();
    expect(canonical ?? "").toMatch(new RegExp(route.path.replace(/\//g, "\\/") + "\\/?$"));
  });
}
