import { test, expect, request } from "@playwright/test";
import { ADMIN, EDITOR, fakeIp, login, tryLogin } from "./helpers";

const PDF = "/uploads/2026/10/c203c7c1-75cb-4b1c-abab-16424ca5118d.pdf";

test.describe("HTTP security headers", () => {
  for (const path of ["/bn", "/admin/login", PDF]) {
    test(`headers on ${path}`, async ({ request }) => {
      const res = await request.get(path, { headers: { Range: "bytes=0-10" } });
      const h = res.headers();
      expect(h["x-powered-by"], "X-Powered-By leaks the framework").toBeUndefined();
      expect(h["x-content-type-options"]).toBe("nosniff");
      expect(h["referrer-policy"]).toBeTruthy();
      expect(h["content-security-policy"] || "").toContain("frame-ancestors");
      expect(h["content-security-policy"] || "").toContain("object-src 'none'");
      expect(h["permissions-policy"]).toBeTruthy();
    });
  }
});

test.describe("Uploads", () => {
  test("PDF download supports byte ranges (resumable, low memory)", async ({ request }) => {
    const res = await request.get(PDF, { headers: { Range: "bytes=0-99" } });
    expect(res.status()).toBe(206);
    expect((await res.body()).length).toBe(100);
    expect(res.headers()["content-range"]).toMatch(/^bytes 0-99\/\d+$/);
  });
  test("path traversal is blocked", async ({ request }) => {
    for (const p of ["/uploads/..%2f..%2f.env", "/uploads/%2e%2e/%2e%2e/package.json", "/uploads/..%5c..%5c.env"]) {
      expect((await request.get(p)).status(), p).toBe(404);
    }
  });
  test("upload API refuses anonymous users", async ({ request }) => {
    const res = await request.post("/api/admin/upload", { multipart: { file: { name: "a.png", mimeType: "image/png", buffer: Buffer.from("89504e470d0a1a0a", "hex") } } });
    expect(res.status()).toBe(401);
  });
  test("HTML disguised as an image is rejected", async ({ page }) => {
    await login(page, EDITOR);
    const res = await page.request.post("/api/admin/upload", { multipart: { file: { name: "x.png", mimeType: "image/png", buffer: Buffer.from("<html><script>alert(1)</script></html>") } } });
    expect(res.status()).toBe(400);
    const svg = await page.request.post("/api/admin/upload", { multipart: { file: { name: "x.svg", mimeType: "image/svg+xml", buffer: Buffer.from("<svg onload=alert(1)>") } } });
    expect(svg.status()).toBe(400);
  });
});

test.describe("Authentication", () => {
  test("login lockout cannot be bypassed by changing X-Forwarded-For", async ({ browser }) => {
    const email = ADMIN.email.replace("audit-admin", `lock-${Date.now()}`); // unknown account: never locks a real one
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    for (let i = 0; i < 5; i++) {
      await page.setExtraHTTPHeaders({ "x-forwarded-for": `203.0.113.${i + 1}` });
      await tryLogin(page, email, "wrong-password");
    }
    await page.setExtraHTTPHeaders({ "x-forwarded-for": "198.51.100.77" });
    const msg = await tryLogin(page, email, "wrong-password");
    expect(msg).toMatch(/Too many/i);
    await ctx.close();
  });

  test("a stolen session cookie stops working after logout", async ({ browser }) => {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await login(page, EDITOR);
    const cookie = (await ctx.cookies()).find((c) => c.name === "beprc_session");
    expect(cookie).toBeTruthy();
    await page.goto("/admin");
    await page.getByRole("button", { name: /log ?out|sign out/i }).click();
    await expect(page).toHaveURL(/\/admin\/login/);
    const thief = await request.newContext({ baseURL: page.url().replace(/\/admin.*$/, ""), extraHTTPHeaders: { cookie: `beprc_session=${cookie!.value}` } });
    const res = await thief.get("/admin/account", { maxRedirects: 0 });
    expect(res.status(), "old cookie must not open the admin panel").not.toBe(200);
    await ctx.close();
  });

  test("login does not redirect to other sites", async ({ page }) => {
    await page.setExtraHTTPHeaders({ "x-real-ip": fakeIp() });
    await page.goto("/admin/login?next=//evil.example/admin");
    await page.fill('input[name="email"]', EDITOR.email);
    await page.fill('input[name="password"]', EDITOR.password);
    await page.click('button:has-text("Sign in")');
    await page.waitForURL(/localhost/);
    expect(new URL(page.url()).host).toMatch(/^localhost/);
  });
});

test.describe("Authorization", () => {
  test("anonymous users cannot reach admin pages or data", async ({ request }) => {
    for (const p of ["/admin", "/admin/users", "/admin/settings"]) {
      const res = await request.get(p, { maxRedirects: 0 });
      expect([302, 303, 307, 308], p).toContain(res.status());
    }
    expect((await request.get("/api/admin/subscribers")).status()).toBe(401);
  });
  test("preview=1 does not reveal drafts to anonymous users", async ({ request }) => {
    const res = await request.get("/en?preview=1");
    expect(res.status()).toBe(200);
    expect(await res.text()).not.toContain("reading the PDF");
  });
  test("editor cannot export subscribers or open admin-only pages", async ({ page }) => {
    await login(page, EDITOR);
    expect((await page.request.get("/api/admin/subscribers")).status()).toBe(403);
    await page.goto("/admin/users");
    await expect(page).toHaveURL(/denied=1/);
  });
  test("editor cannot reorder a published article", async ({ page }) => {
    await login(page, EDITOR);
    await page.goto("/admin/issues");
    const link = page.locator('a[href^="/admin/issues/"]:visible').filter({ hasNotText: /new issue/i }).first();
    await link.click();
    const moveForms = page.locator('form:has(button[title="Move down"])');
    // the move buttons must not be offered to an editor for published items
    const enabled = await moveForms.locator('button[title="Move down"]:not([disabled])').count();
    expect(enabled).toBe(0);
  });
});
