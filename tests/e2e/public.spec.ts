import { test, expect, type Page } from "@playwright/test";

// Functional checks of the public reading experience, using the issues copied from the real database.

/** First article link on the current issue page (/lang/issues/<issue>/<article>). */
async function firstArticleHref(page: Page, lang: string) {
  return page.locator(`main a[href^="/${lang}/issues/"]`).evaluateAll((as) =>
    as.map((a) => a.getAttribute("href")!).find((h) => h.split("?")[0].split("/").length === 5 && !h.endsWith("/read")),
  );
}

async function openFirstIssue(page: Page, lang: string) {
  await page.goto(`/${lang}`);
  const issue = await page.locator(`main a[href^="/${lang}/issues/"]`).first().getAttribute("href");
  await page.goto(issue!);
  return issue!;
}

test("root redirects to Bangla home", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/bn$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "bn");
});

for (const lang of ["bn", "en"] as const) {
  test(`${lang}: home -> issue -> article -> reader`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const home = await page.goto(`/${lang}`);
    expect(home?.status()).toBe(200);
    const issue = await openFirstIssue(page, lang);
    expect(issue).toMatch(new RegExp(`^/${lang}/issues/[^/]+$`));
    const href = await firstArticleHref(page, lang);
    expect(href, "issue page lists at least one article").toBeTruthy();
    const art = await page.goto(href!);
    expect(art?.status()).toBe(200);
    await expect(page.locator("main h1")).toBeVisible();
    expect((await page.goto(`${issue}/read`))?.status()).toBe(200);
    expect(errors, "no client-side JavaScript errors").toEqual([]);
  });
}

test("language switch goes to the other language", async ({ page }) => {
  await page.goto("/bn");
  await page.locator('header a[href^="/en"]').first().click();
  await expect(page).toHaveURL(/\/en/);
});

test("search returns results and handles odd input safely", async ({ page }) => {
  expect((await page.goto("/en/search?q=energy"))?.status()).toBe(200);
  await expect(page.locator("main")).toContainText(/energy/i);
  for (const q of ["%", "_", "'\"<script>alert(1)</script>", "a".repeat(5000)]) {
    const r = await page.goto(`/en/search?q=${encodeURIComponent(q)}`);
    expect(r?.status(), q.slice(0, 20)).toBe(200);
    expect(await page.content()).not.toContain("<script>alert(1)</script>");
  }
});

test("unknown pages return 404", async ({ request }) => {
  for (const p of ["/bn/issues/does-not-exist", "/en/issues/volume-01-issue-01/nope", "/xx", "/fr/issues"]) {
    expect((await request.get(p)).status(), p).toBe(404);
  }
});

test("feeds, sitemap and robots are valid", async ({ request }) => {
  const feed = await request.get("/en/feed.xml");
  expect(feed.status()).toBe(200);
  expect(await feed.text()).toContain("<rss");
  expect(await (await request.get("/sitemap.xml")).text()).toContain("<urlset");
  expect(await (await request.get("/robots.txt")).text()).toContain("Disallow: /admin");
});

test("share image renders for an article", async ({ page }) => {
  await openFirstIssue(page, "en");
  const href = await firstArticleHref(page, "en");
  const img = await page.request.get(`${href}/share.jpg`);
  expect(img.status()).toBe(200);
  expect(img.headers()["content-type"]).toBe("image/jpeg");
});

test("Bangla page of an English-only article marks the text as English", async ({ page }) => {
  await openFirstIssue(page, "en");
  const href = await firstArticleHref(page, "en");
  await page.goto(href!.replace(/^\/en/, "/bn"));
  await page.getByRole("tab").first().click().catch(() => {});
  await expect(page.locator('.article-body[lang="en"]')).toHaveCount(1);
  await expect(page.getByTestId("english-only-note")).toBeVisible();
});

test("subscribe form shows consent text and works", async ({ page }) => {
  await page.setExtraHTTPHeaders({ "x-real-ip": `10.9.${Date.now() % 250}.1` });
  await page.goto("/en");
  await expect(page.getByTestId("subscribe-consent")).toBeVisible();
  const form = page.locator("form:has(input[name=email])").last();
  await form.locator("input[name=email]").fill(`audit+${Date.now()}@test.local`);
  await form.locator("button").click();
  await expect(page.getByText("✓")).toBeVisible();
});
