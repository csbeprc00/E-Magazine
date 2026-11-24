import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// WCAG 2.1 AA automated checks (axe) at phone, tablet and desktop widths.
// Automated tools catch only part of WCAG; the audit report lists the manual checks still needed.
const widths = [360, 768, 1280];

async function urls(page: Page) {
  await page.goto("/en");
  const issue = await page.locator('main a[href^="/en/issues/"]').first().getAttribute("href");
  await page.goto(issue!);
  const article = await page.locator('main a[href^="/en/issues/"]').evaluateAll((as) =>
    as.map((a) => a.getAttribute("href")!).find((h) => h.split("/").length === 5 && !h.endsWith("/read")),
  );
  return ["/bn", "/en", issue!, article!, article!.replace(/^\/en/, "/bn"), `${issue}/read`, "/en/search?q=energy", "/admin/login"];
}

for (const w of widths) {
  test(`axe WCAG 2.1 AA + no sideways scroll at ${w}px`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: 900 });
    const report: string[] = [];
    for (const url of await urls(page)) {
      await page.goto(url);
      const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      for (const v of r.violations) {
        report.push(`${url} [${v.impact}] ${v.id}: ${v.nodes.length} element(s) - ${v.help} :: ${v.nodes[0]?.target.join(" ")}`);
      }
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      if (overflow > 1) report.push(`${url} horizontal overflow ${overflow}px`);
    }
    console.log(`\n--- ${w}px ---\n` + (report.join("\n") || "no violations"));
    expect(report, report.join("\n")).toEqual([]);
  });
}
