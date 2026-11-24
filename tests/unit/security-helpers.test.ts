import { describe, expect, it } from "vitest";
import { clientIp } from "@/lib/client-ip";
import { RateLimiter } from "@/lib/rate-limit";
import { parseRange } from "@/lib/range";
import { isPrivateAddress, assertPublicHttps } from "@/lib/safe-fetch";
import { contrastRatio, ensureContrast } from "@/lib/contrast";
import { cleanHtml } from "@/lib/sanitize";
import { slugify, pageRange, stripHtml } from "@/lib/utils";
import { pick } from "@/lib/i18n";

describe("clientIp", () => {
  const h = (o: Record<string, string>) => new Headers(o);
  it("prefers X-Real-IP set by Nginx", () => {
    expect(clientIp(h({ "x-real-ip": "198.51.100.7", "x-forwarded-for": "1.2.3.4" }))).toBe("198.51.100.7");
  });
  it("uses the LAST X-Forwarded-For entry (added by our proxy), not the spoofable first one", () => {
    expect(clientIp(h({ "x-forwarded-for": "6.6.6.6, 203.0.113.9" }))).toBe("203.0.113.9");
  });
  it("ignores junk", () => {
    expect(clientIp(h({ "x-real-ip": "<script>" }))).toBe("unknown");
    expect(clientIp(h({}))).toBe("unknown");
  });
});

describe("RateLimiter", () => {
  it("blocks after the limit within the window and recovers after it", () => {
    const r = new RateLimiter(3, 1000);
    expect([r.hit("a", 0), r.hit("a", 1), r.hit("a", 2), r.hit("a", 3)]).toEqual([true, true, true, false]);
    expect(r.blocked("a", 500)).toBe(true);
    expect(r.blocked("a", 1500)).toBe(false);
  });
  it("keeps memory bounded under a flood of different keys", () => {
    const r = new RateLimiter(5, 60_000, 1000);
    for (let i = 0; i < 50_000; i++) r.hit(`ip-${i}`, i);
    expect(r.size).toBeLessThanOrEqual(1000);
  });
});

describe("parseRange", () => {
  it("parses normal, open-ended and suffix ranges", () => {
    expect(parseRange("bytes=0-99", 1000)).toEqual([0, 99]);
    expect(parseRange("bytes=900-", 1000)).toEqual([900, 999]);
    expect(parseRange("bytes=-100", 1000)).toEqual([900, 999]);
    expect(parseRange("bytes=0-5000", 1000)).toEqual([0, 999]);
  });
  it("rejects unsatisfiable ranges and ignores unsupported ones", () => {
    expect(parseRange("bytes=1000-", 1000)).toBe("invalid");
    expect(parseRange("bytes=50-10", 1000)).toBe("invalid");
    expect(parseRange("bytes=0-1,5-6", 1000)).toBeNull();
    expect(parseRange("items=0-1", 1000)).toBeNull();
    expect(parseRange(null, 1000)).toBeNull();
  });
});

describe("safe outbound fetch", () => {
  it("treats internal addresses as private", () => {
    for (const ip of ["127.0.0.1", "10.1.2.3", "172.16.0.1", "192.168.1.1", "169.254.169.254", "0.0.0.0", "::1", "fd00::1", "::ffff:127.0.0.1", "100.64.0.1"]) {
      expect(isPrivateAddress(ip), ip).toBe(true);
    }
    for (const ip of ["8.8.8.8", "142.250.1.1", "2606:4700::1111"]) expect(isPrivateAddress(ip), ip).toBe(false);
  });
  it("refuses http, odd ports, credentials and internal hosts", async () => {
    await expect(assertPublicHttps("http://example.com/a.pdf")).rejects.toThrow(/https/);
    await expect(assertPublicHttps("https://example.com:8443/a.pdf")).rejects.toThrow(/port/);
    await expect(assertPublicHttps("https://user:pw@example.com/a.pdf")).rejects.toThrow(/user name/);
    await expect(assertPublicHttps("https://127.0.0.1/a.pdf")).rejects.toThrow(/internal/);
    await expect(assertPublicHttps("https://[::1]/a.pdf")).rejects.toThrow(/internal/);
    await expect(assertPublicHttps("https://localhost/a.pdf")).rejects.toThrow(/internal/);
  });
});

describe("theme contrast", () => {
  it("darkens the default BEPRC green until white text passes WCAG AA", () => {
    expect(contrastRatio("#ffffff", "#00A63E")).toBeLessThan(4.5); // the original colour fails
    const fixed = ensureContrast("#00A63E", ["#ffffff"], 4.6);
    expect(contrastRatio("#ffffff", fixed)).toBeGreaterThanOrEqual(4.6);
  });
  it("leaves colours that already pass unchanged", () => {
    expect(ensureContrast("#005020", ["#ffffff"], 4.5)).toBe("#005020");
  });
});

describe("cleanHtml (article sanitiser)", () => {
  it("removes scripts, event handlers, javascript: links, iframes and styles", () => {
    const out = cleanHtml('<p onclick="x()">hi</p><script>alert(1)</script><img src=x onerror=alert(1)><a href="javascript:alert(1)">a</a><iframe src="//e"></iframe><p style="background:url(javascript:x)">s</p>')!;
    expect(out).not.toMatch(/script|onerror|onclick|javascript:|iframe|style=/i);
    expect(out).toContain("<p>hi</p>");
  });
  it("forces safe link attributes", () => {
    expect(cleanHtml('<a href="https://eprc.gov.bd">x</a>')).toContain('rel="noopener noreferrer"');
  });
  it("keeps Bangla text intact", () => {
    expect(cleanHtml("<p>বাংলাদেশ জ্বালানি</p>")).toBe("<p>বাংলাদেশ জ্বালানি</p>");
  });
});

describe("small helpers", () => {
  it("slugify makes safe URLs and has a fallback for Bangla-only titles", () => {
    expect(slugify("Energy: Solar & Wind 2026!")).toBe("energy-solar-wind-2026");
    expect(slugify("../../etc/passwd")).toBe("etc-passwd");
    expect(slugify("বাংলা শিরোনাম", "item")).toMatch(/^item-/);
  });
  it("pageRange is capped", () => {
    expect(pageRange(5, 7)).toEqual([5, 6, 7]);
    expect(pageRange(1, 10_000).length).toBe(41);
    expect(pageRange(null, 3)).toEqual([]);
  });
  it("stripHtml and pick", () => {
    expect(stripHtml("<p>a&nbsp;b</p>")).toBe("a b");
    expect(pick("bn", "", "English")).toBe("English");
    expect(pick("bn", null, null)).toBe("");
  });
});
