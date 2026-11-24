# Evidence, phase by phase

Everything below was run on 2026-11-24 on the development PC (Intel i5-1135G7, 4 cores / 8 threads, 8 GB RAM, Windows 11). The PC ran a **local production build** (`next start`) against the **test database** `beprc_newsletter_test`, a copy of the real data served by a separate MariaDB 10.4 instance on port 3307, plus a copy of the uploads. Nothing was run against a live server.

Raw outputs are in `audit/evidence/`. To re-run, see `audit/README.md`.

## 1. Architecture and codebase

- Next.js 15 App Router with a single process: public pages and the admin panel in one app; server actions for every admin write; Prisma with MySQL; files on local disk; PDF split with pdf.js inside the web process.
- **Static analysis**
  - `tsc --noEmit`: **5 errors** on the baseline (`evidence/tsc-baseline.txt`), so **`next build` failed** (`evidence/build-baseline.txt`) → P0-01. Both are clean now (`build-after-fixes.txt`).
  - ESLint is not installed, and builds skip it. Not added (not in the approved tools) → P2-11.
  - `npm audit --omit=dev`: 33 (5 high) on the baseline. See P2-04 for what was fixed and what remains (`npm-audit-baseline.json`, `npm-audit-after.json`).
- **Design risks:** the PDF split runs inside the web process (P1-08); every page is rendered on demand (P1-09); the in-memory limiters only work for a single process (P2-05).

## 2. Functional testing (`tests/e2e/public.spec.ts`, `admin.spec.ts`)

Covered, in both languages where relevant:
- **Reading path:** `/` redirects to `/bn`; home → issue → article → online reader.
- **Navigation and discovery:** language switch, search (including `%`, `_`, quotes, `<script>` and 5,000-character input), 404s for unknown issues, articles and languages, RSS, sitemap, robots, share image (JPEG).
- **New behaviour:** the Bangla "English only" note; subscribe with consent text.
- **Admin:** open an article; sanitised save; editor cannot publish by forging the status; restore; audit log entries; the 12-character password rule.

Functional defects found besides the security items:
- P0-01 (build plus null crash).
- P3-01 (no add or delete for single articles, though the README describes it).
- P2-15 (wrong error text when rate-limited).
- P2-14 (mobile overflow).

## 3. Security (scripted probes, `tests/e2e/security.spec.ts`; **not** an OWASP ZAP scan)

| Probe | Baseline | After |
|---|---|---|
| Security headers on `/bn`, `/admin/login` and a PDF | missing; `X-Powered-By: Next.js` | present (CSP, HSTS, XFO, nosniff, Referrer-Policy, Permissions-Policy, COOP) |
| Login lockout with rotating `X-Forwarded-For` | **bypassed** (6th attempt: "Wrong email or password") | locked ("Too many failed attempts") |
| Stolen cookie reused after logout | **worked** (200 on `/admin/account`) | refused |
| Byte-range download | ignored (200, full 67 MB) | 206, exactly 100 bytes |
| Path traversal `..%2f`, `%2e%2e`, `..%5c` | 404 | 404 |
| Anonymous access to `/admin/*`, `/api/admin/*`, upload | redirect / 401 | same |
| Editor → subscriber CSV / users page | 403 / redirect | same |
| Editor reorders a published item | UI hid it, server **allowed** it | refused server-side |
| HTML or SVG disguised as an image upload | 400 | 400 |
| Open redirect `?next=//evil.example` | stays on site | stays on site |
| `?preview=1` without login | no drafts shown | same |
| Stored XSS via the article body (script, `onerror`, `javascript:`, iframe) | stripped | stripped |
| SSRF via PDF or cover link to a private IP or localhost | **fetched** (code review) | refused (unit tests) |

Not tested, so these remain risks: a DAST crawler/fuzzer (ZAP), TLS configuration (no HTTPS locally), CSRF beyond Next.js's built-in Origin check for server actions, and dependency exploitability beyond `npm audit`.

## 4. Database

- **Engine and charset:** InnoDB with `utf8mb4_unicode_ci`. Foreign keys are present: Article→Issue cascades on delete; Article→User is set to null.
- **Indexes:** `Article(status, publishedAt)`, `Article(category)`, `Article(issueId, slug)` unique, `Issue(status, publishedAt)`. These are enough for current volumes (3 issues, 52 articles).
- **Finding P2-02:** `Created_tmp_disk_tables` went 1 → 0 for search and "Most read" after the id-first rewrite. Measured with `FLUSH STATUS` / `SHOW SESSION STATUS` on the test DB.
- **Schema management:** moved from `db push` to versioned migrations (P1-06). The upgrade path (`migrate resolve --applied 0_init`, then `migrate deploy`) was **executed** on the test DB, and `migrate status` reports it up to date.
- **Real-data backup taken before any work:** 510,527 bytes, SHA-256 prefix `9a710c1bf2db0c6b`. Your local XAMPP server itself does not start (P1-11), so the data was read from a file copy with grant tables skipped.

## 5. Automated tests now in the repo

| Suite | Command | Result (final run) |
|---|---|---|
| Unit (Vitest), 17 tests: IP parsing, rate limiter, Range parser, SSRF guard, contrast, sanitiser, helpers | `npm test` | **17 / 17 pass** (`evidence/vitest-final.txt`) |
| End-to-end (Playwright): public, admin, security, accessibility, caching | `npm run test:e2e` (server running) | **38 / 38 pass** (`evidence/playwright-caching.txt`); before caching 33 / 33 (`evidence/playwright-after-fixes.txt`). The baseline run had **15 failures** (`evidence/playwright-baseline.txt`); 4 of them were bugs in my first draft of the tests, fixed and re-run before counting. |

## 6. UI/UX, accessibility and responsiveness

- axe-core (WCAG 2.0/2.1 A + AA rules) on 8 pages at 360, 768 and 1280 px. **Baseline:** colour-contrast failures on every public page (up to 57 elements per page), label/name mismatches on share and text-size buttons, and sideways scroll of 296 px (reader, 360 px) and 3 px (home, 768 px). **After: 0 violations, no sideways scroll.**
- axe catches only part of WCAG. Still to check by hand: keyboard-only use of the admin editor, screen-reader reading order of the page images in the online reader, and Bangla screen-reader pronunciation.
- Lighthouse was **not run** (not approved for install).

## 7. Performance

**File serving (P1-04):** 20 parallel downloads of the 67 MB PDF.

| | Server memory before | Peak | Increase |
|---|---|---|---|
| Baseline (read whole file) | 411 MB | 1,097 MB | +686 MB |
| Streaming | 55 MB | 208 MB | +153 MB |

**Unloaded page timings** (median of 15): home 24 ms, issue 19 ms, article 15 ms, reader 16 ms, search 41 ms.

## 8. Load, stress, spike and endurance (`audit/scripts/load.mjs`; **not k6**)

Each virtual user opens a random public page (60% articles, 15% issues, 15% home, 5% search, 5% reader) and then waits 1–3 s. The generator ran **on the same 4-core PC** as the server and database, so it competes with them for CPU. Treat the numbers as conservative.

> **Measurement correction.** The first runs (kept in `evidence/load/flawed-sampler/`) sampled server memory with a *synchronous* PowerShell call. That froze the generator for about 1 s every 10 s, added the freeze to in-flight requests' measured latency, and made its 10-second windows drift from real time (which overstated throughput). I found this while reviewing the endurance run, fixed the script (async sampling, wall-clock schedule and windows), and **re-ran every profile**. Only the corrected runs below count.

| Profile (corrected script, **before page caching**) | Requests | Throughput | p50 | p95 | p99 | Errors | Peak server memory | Target (p95 < 800 ms, < 1% errors) |
|---|---|---|---|---|---|---|---|---|
| Load: 100 users for 2 min | 6,833 | ~48/s at 100 users | 49 ms | **323 ms** | 1,258 ms | **0%** | 600 MB | **Met** (one 10-s window reached p95 1.9 s) |
| Stress: 50 → 400 users | 11,696 | saturates at **~50–60/s** | 2,256 ms | 8,081 ms | 9,583 ms | **0%** | 642 MB | Not met above ~120–150 users (expected for a stress test) |
| Spike: 10 → 500 users in 10 s | 4,304 | ~50/s | 6,996 ms | 10,232 ms | 19,894 ms | **0%** | 764 MB | Not met. No errors; recovered to p95 165 ms within ~20 s. |
| Endurance: 30 users × 30 min | 26429 | ~14/s | 21 ms | 87 ms | 835 ms | **0%** | 527 MB | **Met** (see §8a) |

Also observed in the superseded stress run: **818 HTTP 500s**. Their cause was MariaDB's on-disk temporary tables filling the test PC's full C: drive. That led to finding P2-02 (fixed); afterwards there were 0 errors.

**Conclusion before caching.** One Node process on this PC rendered about 50–60 pages a second. 100 readers (~48/s) met the target with almost no headroom, and a 500-reader burst queued for 7–20 s.

### 8b. After page caching (approved 2026-11-24; pages cached for 1 hour, cleared on every admin save)

| Profile | Requests | Throughput | p50 | p95 | p99 | Errors | Peak server memory | Target |
|---|---|---|---|---|---|---|---|---|
| Load: 100 users | 7138 | 42.7/s avg | 6 ms | **25 ms** | 37 ms | **0%** | 517 MB | **Met** |
| Stress: 50 → 400 users | 27112 | 99.4/s avg | 7 ms | **32 ms** | 70 ms | **0%** | 566 MB | **Met** |
| Spike: 10 → 500 users in 10 s | 17597 | 143.5/s avg | 16 ms | **122 ms** | 746 ms | **0%** | 605 MB | **Met** |

p95 at 400 users went from 8,081 ms to 32 ms, and in the 500-user spike from 10,232 ms to 122 ms. The server now delivers far more pages per second than the test PC can generate requests, so the real ceiling on BCC hardware is likely higher than measured here. Search and the issue page's search/filter view are still built per request (about 5% of traffic in the test mix).

**0%** | 566 MB | **Met** |
| Spike: 10 → 500 users in 10 s | 17597 | 143.5/s avg | 16 ms | **122 ms** | 746 ms | **0%** | 605 MB | **Met** |
