# Issue tracker: production-readiness audit

Branch `audit/production-readiness` · audit date 2026-11-24 · baseline commit `a95e769`

**Severity**
- **P0:** blocks release, or the site is broken.
- **P1:** must be fixed or explicitly accepted before go-live (security, data, operations).
- **P2:** should be fixed soon after go-live.
- **P3:** minor issue, or a documented and accepted limitation.

**Status**
- **FIXED:** fixed and verified by a test or a measurement.
- **PARTIAL:** mitigated, but work remains.
- **OPEN:** not fixed. The reason is given.

| ID | Sev | Area | Issue | Status | Evidence / verification |
|---|---|---|---|---|---|
| P0-01 | P0 | Build | `npm run build` failed on 5 TypeScript errors (`titleEn` may be null). The README deployment could not work. The same code crashed article pages whose English title was empty. | FIXED | `evidence/build-baseline.txt` (exit 1) → `build-after-fixes.txt` (exit 0). `build` now type-checks first. |
| P1-01 | P1 | Security | The login lockout and subscribe limit trusted the **first** `X-Forwarded-For` value. The README's Nginx config appends to that header, so an attacker sets it. Five wrong passwords with rotating fake IPs, then a sixth, were never locked. | FIXED | `security.spec.ts` "lockout cannot be bypassed" failed on baseline, passes now. IP now comes from `X-Real-IP`, falling back to the last XFF hop. Per-account lockout is stored in the database (survives restarts). Per-email and per-IP limits use bounded memory. |
| P1-02 | P1 | Security | Session tokens could not be revoked. After logout, password change, role change or disabling a user, a copied cookie kept working for up to 8 hours. | FIXED | "stolen session cookie stops working after logout" failed on baseline, passes now (`sessionVersion`). |
| P1-03 | P1 | Governance | No audit trail of who logged in, published, deleted, or changed settings and users. | FIXED | New `AuditLog` table and `/admin/audit` page (admins only). Covered by e2e test "admin actions are recorded". |
| P1-04 | P1 | Performance | `/uploads/*` read each file **whole into memory** and ignored `Range`. 20 parallel downloads of the 67 MB issue PDF pushed the server from 411 MB to 1,097 MB; the README sizes the server at "about 1 GB RAM". | FIXED | Files are now streamed with Range/ETag/HEAD support. Same test: peak 208 MB (+153 MB vs +686 MB). Range test returns 206. `evidence/EVIDENCE.md` §7. |
| P1-05 | P1 | Security | No security headers (CSP, HSTS, X-Frame-Options, Referrer-Policy, Permissions-Policy); `X-Powered-By: Next.js` exposed. | FIXED | `security.spec.ts` header tests failed on baseline, pass now. |
| P1-06 | P1 | Database | Schema managed with `prisma db push`: no migration history and no safe, repeatable upgrades. | FIXED | `prisma/migrations/0_init` (baseline) plus `20261124000000_audit_hardening` (adds only). Applied to the test DB with `migrate resolve` + `migrate deploy`; `migrate status` is clean. |
| P1-07 | P1 | Accessibility | WCAG 2.1 AA contrast failed on every public page. White on brand green `#00A63E` is 3.21:1 and white on red `#ED3131` is 4.13:1; 4.5:1 is required. | FIXED | Theme colours are darkened automatically (same hue) to ≥ 4.6:1. axe: from 4 rule types on 8 pages to **0 violations** at 360, 768 and 1280 px. |
| P1-08 | P1 | Architecture | The PDF split (pdf.js parsing plus rendering 56 page images) runs **inside the web server process** (`void runSplit`). It competes with readers for CPU, dies on restart, and may not be allowed on BCC hosting. | OPEN | Needs your approval: run the split as a separate worker process (see GO-NO-GO). |
| P1-09 | P1 | Performance | Every public page is rendered from the database on every request (`force-dynamic`), on one Node process, which tops out at ~50–60 pages/s on the test PC. 100 readers (~48 pages/s) meets the target (p95 323 ms, 0 errors) with **almost no headroom**; a 500-reader burst queues for 7–20 s (0 errors). | OPEN | `evidence/load/*.json` (corrected runs). Needs your approval for page caching and/or more server processes. |
| P1-10 | P1 | Operations | No backup automation or restore procedure; the README only says "back up regularly". | PARTIAL | Added `deploy/backup.sh` (database dump plus uploads, with retention) and a restore procedure in `deploy/DEPLOY.md`. **It still has to be scheduled on the BCC server, and a restore drill done.** |
| P1-11 | P1 | Environment | The local XAMPP MariaDB 10.4 **does not start**: its privilege tables are corrupt ("Incorrect file format 'db'", since 2026-11-01). MariaDB 10.4 has been end-of-life since June 2024. | OPEN (yours) | Your data is intact and backed up (`D:\Beprc_Ali\backups\beprc_newsletter-2026-11-24-preaudit.sql`). Repair or reinstall XAMPP MySQL. Production must use MySQL 8.0+ / MariaDB 10.11+. |
| P1-12 | P1 | Security | The seed creates the first admin with the README's known password `ChangeMe@123`, with nothing forcing a change. | FIXED | The seed now refuses, in production, to use that password or anything under 12 characters. |
| P2-01 | P2 | Security | The server fetched any admin-supplied URL (PDF link, cover image) with no size, time or address limits. That allowed SSRF into the data-centre network and running out of memory on huge files. | FIXED | `safe-fetch.ts`: https only, port 443, private, loopback and metadata addresses blocked after every redirect, 100 MB / 3 min for PDFs, 10 MB / 8 s for images. Unit tests. |
| P2-02 | P2 | Database | Search and "Most read" sorted full rows including LONGTEXT bodies. MariaDB built an **on-disk temporary table on every home-page view** (`Created_tmp_disk_tables` 1 → 0). | FIXED | Queries now sort ids only, then load rows. The stress test's 818 HTTP 500s were these temp tables filling drive C: (test environment); 0 errors after the fix. |
| P2-03 | P2 | Performance | The article page loaded the full text of **every** article in its issue, twice per request (metadata plus page). | FIXED | Siblings are now slug and titles only; the article query is deduped per request with `cache()`. |
| P2-04 | P2 | Dependencies | 33 known vulnerabilities (5 high). | PARTIAL | Next 15.5.28 → 15.5.29 (fixes the response-injection and cookie advisories for self-hosted Next). Remaining: **TipTap v2** (moderate; only the admin editor; all HTML is sanitised server-side; fix needs v3, a major upgrade). **Prisma CLI** (`effect`, `deepmerge-ts`; build-time tool, not the runtime client; fix needs Prisma 7). **PostCSS inside Next** (build-time CSS; fix needs Next 16). |
| P2-05 | P2 | Security | Per-IP and per-email limits are in memory, so they are per process and reset on restart. | PARTIAL | Account lockout is in the database. Memory limits are bounded (unit test: 50k keys stay ≤ 1k). Needs a shared store if more processes are added. |
| P2-06 | P2 | Security | The CSP still allows `'unsafe-inline'` scripts (Next.js inlines its bootstrap scripts). | OPEN | Needs nonce-based CSP via middleware; deferred. Other CSP directives already block framing, plugins, `<base>` and foreign form targets. |
| P2-07 | P2 | Security | Minimum password length was 8. | FIXED | 12 for new and reset passwords (existing passwords keep working). E2E test. |
| P2-08 | P2 | Authorisation | `moveArticleAction` only required login, so an editor could reorder **published** items by posting the form directly. | FIXED | Server-side check plus e2e test. |
| P2-09 | P2 | Privacy | Subscriber emails were collected with no notice of purpose. | FIXED / OPEN | Consent text on the form (bn/en). **A retention period and a privacy page are your decision.** |
| P2-10 | P2 | Accessibility | Bangla pages of English-only articles showed English text marked as Bangla (WCAG 3.1.2) with no explanation. | FIXED | Note "এই লেখাটি শুধু ইংরেজিতে…" plus `lang="en"` on title and body. E2E test. |
| P2-11 | P2 | Code quality | ESLint is not installed and builds skip linting (`ignoreDuringBuilds`). No lint gate exists. | OPEN | Installing ESLint was not in the approved tool list. `tsc --noEmit` is now part of `build`. |
| P2-12 | P2 | Operations | No health endpoint for monitoring. | FIXED | `GET /api/health` checks the database and storage; returns 200 or 503 without internal details. |
| P2-13 | P2 | Data quality | "Most read" counted bots and link-preview fetchers; every view is a database write. | PARTIAL | Bots, crawlers, previewers and headless browsers are not counted. Views are still one write each. |
| P2-14 | P2 | Mobile | The online reader scrolled sideways by 296 px at 360 px width; the subscribe box overflowed at 768 px. | FIXED | axe/overflow test at 360, 768 and 1280 px. |
| P2-15 | P2 | UX | A rate-limited sign-up showed "invalid email". | FIXED | Separate "try again later" message. |
| P3-01 | P3 | Functionality | There is no UI to delete a single article or add one by hand; the README describes "+ Add article". Articles only come from the PDF split. | OPEN | Documentation mismatch. Decide whether manual articles are needed. |
| P3-02 | P3 | Authorisation | Editors can edit any draft, not only their own. | ACCEPTED | Fine for 1–5 trusted staff (confirmed requirement); recorded in the audit log. |
| P3-03 | P3 | Database | Search is `LIKE %term%` across text columns (full scan). | ACCEPTED | 52 articles today (~20 per quarter). Revisit with a FULLTEXT index past ~5,000 articles. |
| P3-04 | P3 | Data safety | Deleting an issue hard-deletes all its articles (no undo). | ACCEPTED | Admin only, confirmation dialog, now audit-logged; restore from backup. |
| P3-05 | P3 | Content | Issues 1 and 2 link their PDF to **Google Drive**. If those files' sharing changes, Download and the reader break. Issue 3 is uploaded. | OPEN | Upload issues 1 and 2's PDFs to the site so they don't depend on Drive. |
| P3-06 | P3 | Content | The PDFs contain **no Bangla text at all** (0 Bengali characters in 112 pages), so every split article is English-only. | ACCEPTED | Confirmed requirement (English with an "English only" note). |
