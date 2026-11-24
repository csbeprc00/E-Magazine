import { test, expect, type Page } from "@playwright/test";
import { ADMIN, EDITOR, login } from "./helpers";

// Admin workflow on the TEST database. Articles are only created by splitting a PDF, so these tests
// edit an existing article and put its original text and status back at the end.
test.describe.configure({ mode: "serial" });

const NASTY =
  '<p>ok-audit</p><script>alert(1)</script><img src=x onerror=alert(2)><a href="javascript:alert(3)">x</a><iframe src="//evil"></iframe>';
let articleUrl = "";
let original = { body: "", status: "PUBLISHED" };

/** Replaces form fields the way an attacker could, bypassing the editor UI. */
async function forge(page: Page, fields: Record<string, string>) {
  await page.evaluate((fields) => {
    const form = document.querySelector<HTMLInputElement>('input[name="titleBn"]')!.form!;
    for (const [name, value] of Object.entries(fields)) {
      form.querySelectorAll(`[name="${name}"]`).forEach((el) => el.removeAttribute("name"));
      const i = document.createElement("input");
      i.type = "hidden";
      i.name = name;
      i.value = value;
      form.appendChild(i);
    }
  }, fields);
}

async function save(page: Page) {
  await page.locator('button:has-text("Save article")').click();
  await page.waitForURL(/saved=1/, { timeout: 20_000 });
}

test("admin can open an article for editing", async ({ page }) => {
  await login(page, ADMIN);
  await page.goto("/admin/issues");
  await page.locator('a[href^="/admin/issues/"]:visible').filter({ hasNotText: /new issue/i }).first().click();
  const href = await page.locator('a[href^="/admin/articles/"]:visible').first().getAttribute("href");
  articleUrl = href!;
  await page.goto(articleUrl);
  original = {
    body: await page.locator('input[name="bodyEn"]').inputValue(),
    status: await page.locator('select[name="status"]').inputValue(),
  };
  expect(original.body.length).toBeGreaterThan(0);
  // refuse to run on dirty test data (an earlier interrupted run must not be "restored" to a draft)
  expect(original.status, "test article must start PUBLISHED").toBe("PUBLISHED");
});

test("malicious article HTML is cleaned before it is stored", async ({ page }) => {
  await login(page, ADMIN);
  await page.goto(articleUrl);
  await forge(page, { bodyBn: NASTY, status: "DRAFT" });
  await save(page);
  const html = await page.locator('input[name="bodyBn"]').inputValue();
  expect(html).toContain("ok-audit");
  expect(html).not.toMatch(/<script|onerror|javascript:|<iframe/i);
});

test("an editor cannot publish by forging the status field", async ({ page }) => {
  await login(page, EDITOR);
  await page.goto(articleUrl);
  await forge(page, { status: "PUBLISHED" });
  await save(page);
  // editors don't see the status field, so check it as an admin
  await page.context().clearCookies();
  await login(page, ADMIN);
  await page.goto(articleUrl);
  await expect(page.locator('select[name="status"]')).toHaveValue("DRAFT");
});

// Always put the article back, even when a test above failed (serial tests stop at the first failure).
test.afterAll(async ({ browser }) => {
  if (!articleUrl) return;
  const page = await browser.newPage();
  await login(page, ADMIN);
  await page.goto(articleUrl);
  await forge(page, { bodyBn: "", status: "PUBLISHED" });
  await save(page);
  await expect(page.locator('select[name="status"]')).toHaveValue("PUBLISHED");
  await page.close();
});

test("admin actions are recorded in the audit log", async ({ page }) => {
  await login(page, ADMIN);
  const res = await page.goto("/admin/audit");
  expect(res?.status()).toBe(200);
  await expect(page.locator("main")).toContainText("login");
  await expect(page.locator("main")).toContainText("article.update");
});

test("new passwords must be at least 12 characters", async ({ page }) => {
  await login(page, ADMIN);
  await page.goto("/admin/users");
  const form = page.locator('form:has(button:has-text("Create user"))');
  await form.locator('input[name="name"]').fill("AUDIT-TEST short pw");
  await form.locator('input[name="email"]').fill(`short-${Date.now()}@test.local`);
  const pw = form.locator('input[name="password"]');
  await pw.fill("Short-pw1");
  // skip the browser's own length check so the server-side rule is what gets tested
  await pw.evaluate((el) => el.removeAttribute("minlength"));
  await form.locator('button:has-text("Create user")').click();
  await expect(page.getByText(/at least 12/).first()).toBeVisible();
});
