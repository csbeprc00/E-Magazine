import type { Page } from "@playwright/test";

// Test accounts created in the TEST database by audit/scripts/test-accounts.mjs.
export const ADMIN = { email: "audit-admin@test.local", password: process.env.TEST_ADMIN_PASSWORD || "Audit-Admin-Pass-2026!" };
export const EDITOR = { email: "audit-editor@test.local", password: process.env.TEST_EDITOR_PASSWORD || "Audit-Editor-Pass-2026!" };

/** Each test gets its own client address so login lockouts in one test never affect another. */
export function fakeIp() {
  return `10.${rand()}.${rand()}.${rand()}`;
}
const rand = () => Math.floor(Math.random() * 250) + 1;

/** Logs in and waits until the admin panel (not the login page) has loaded. */
export async function login(page: Page, who: { email: string; password: string }, ip = fakeIp()) {
  await page.setExtraHTTPHeaders({ "x-real-ip": ip, "x-forwarded-for": ip });
  await page.goto("/admin/login");
  await page.fill('input[name="email"]', who.email);
  await page.fill('input[name="password"]', who.password);
  await page.click('button:has-text("Sign in")');
  await page.waitForURL((u) => u.pathname.startsWith("/admin") && !u.pathname.startsWith("/admin/login"), { timeout: 20_000 });
}

/** Submits the login form and returns the error message shown (empty string if none). */
export async function tryLogin(page: Page, email: string, password: string) {
  await page.goto("/admin/login");
  await page.fill('input[name="email"]', email);
  await page.fill('input[name="password"]', password);
  await page.click('button:has-text("Sign in")');
  const err = page.locator("form p.text-red-700");
  await err.first().waitFor({ timeout: 15_000 }).catch(() => {});
  return (await err.first().textContent().catch(() => null)) || "";
}
