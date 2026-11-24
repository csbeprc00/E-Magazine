import { test, expect, type Page } from "@playwright/test";
import { ADMIN, login } from "./helpers";

// Page caching (approved 2026-11-24): public pages are served from a 1-hour cache, admin saves
// clear it immediately, and draft previews bypass it for logged-in staff only.

async function firstArticle(page: Page) {
  await page.goto("/en");
  const issue = (await page.locator('main a[href^="/en/issues/"]').first().getAttribute("href"))!;
  await page.goto(issue);
  const article = await page.locator('main a[href^="/en/issues/"]').evaluateAll((as) =>
    as.map((a) => a.getAttribute("href")!).find((h) => h.split("/").length === 5 && !h.endsWith("/read")),
  );
  return { issue, article: article! };
}

test("public pages are served from the cache", async ({ page, request }) => {
  const { issue, article } = await firstArticle(page);
  for (const path of ["/bn", "/en", issue, article, `${issue}/read`]) {
    await request.get(path); // first visit renders and stores the page
    const res = await request.get(path);
    expect(res.status(), path).toBe(200);
    expect(res.headers()["x-nextjs-cache"], `${path} should be a cache HIT`).toMatch(/HIT|STALE/);
    expect(res.headers()["cache-control"] || "").toContain("s-maxage=3600");
  }
});

test("issue search and section filter still work (uncached twin)", async ({ page, request }) => {
  const { issue } = await firstArticle(page);
  const res = await request.get(`${issue}?q=energy`);
  expect(res.status()).toBe(200);
  expect(res.headers()["x-nextjs-cache"]).toBeUndefined();
  await page.goto(`${issue}?q=zzzz-no-such-word`);
  await expect(page.getByText(/zzzz-no-such-word/).first()).toBeVisible();
  const cat = await page.request.get(`${issue}?cat=research`);
  expect(cat.status()).toBe(200);
});

test("no Content-Security-Policy violations (fonts, scripts, frames load)", async ({ page }) => {
  const violations: string[] = [];
  page.on("console", (m) => {
    if (/Content Security Policy|Refused to (load|apply|execute|frame)/i.test(m.text())) violations.push(m.text());
  });
  const { issue, article } = await firstArticle(page);
  for (const path of ["/bn", article, `${issue}/read`, "/admin/login"]) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
  }
  expect(violations).toEqual([]);
  // the Bangla web font really loaded
  await page.goto("/bn");
  await page.waitForLoadState("networkidle");
  expect(await page.evaluate(() => document.fonts.check('16px "Noto Sans Bengali"', "বাংলা"))).toBe(true);
});

test("an admin's change shows on the cached public page immediately", async ({ page, browser }) => {
  // pick an article from the admin side, and read its public address from the admin page
  await login(page, ADMIN);
  await page.goto("/admin/issues");
  await page.locator('a[href^="/admin/issues/"]:visible').filter({ hasNotText: /new issue/i }).first().click();
  const adminUrl = (await page.locator('a[href^="/admin/articles/"]:visible').first().getAttribute("href"))!;
  await page.goto(adminUrl);
  const article = (await page.locator('a[href^="/en/issues/"]').first().getAttribute("href"))!;
  expect(article).toMatch(/^\/en\/issues\/[^/]+\/[^/?]+$/);
  const original = await page.locator('select[name="status"]').inputValue();
  expect(original).toBe("PUBLISHED");

  // a visitor warms the cache
  const visitor = await browser.newContext();
  expect((await visitor.request.get(article)).status()).toBe(200);
  expect((await visitor.request.get(article)).headers()["x-nextjs-cache"]).toMatch(/HIT|STALE/);

  // admin unpublishes it, and the visitor no longer sees it, without waiting for the 1-hour cache
  await page.selectOption('select[name="status"]', "DRAFT");
  await page.locator('button:has-text("Save article")').click();
  await page.waitForURL(/saved=1/);
  expect((await visitor.request.get(article)).status()).toBe(404);

  // admin previews the draft through draft mode; the visitor still gets 404
  await page.goto(`/api/admin/preview?path=${article}`);
  await expect(page.locator("main h1")).toBeVisible();
  await expect(page.getByText("Preview mode")).toBeVisible();
  expect((await visitor.request.get(article)).status()).toBe(404);
  await page.goto("/api/admin/preview?exit=1&path=/en");

  // restore, and the visitor sees it again straight away
  await page.goto(adminUrl);
  await page.selectOption('select[name="status"]', original);
  await page.locator('button:has-text("Save article")').click();
  await page.waitForURL(/saved=1/);
  expect((await visitor.request.get(article)).status()).toBe(200);
  await visitor.close();
});

test("anonymous visitors cannot switch on preview", async ({ request }) => {
  const res = await request.get("/api/admin/preview?path=/bn", { maxRedirects: 0 });
  expect(res.status()).toBe(401);
});

test("view counting endpoint accepts readers and ignores junk", async ({ request }) => {
  expect((await request.post("/api/views", { data: { id: "abc" } })).status()).toBe(400);
  const res = await request.post("/api/views", { data: { id: 1 }, headers: { "user-agent": "Mozilla/5.0 Test" } });
  expect(res.status()).toBe(204);
});
