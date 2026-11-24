# Production-readiness decision

**Decision: NO-GO today. It can become GO after the conditions below are met, most of which are not code work.**

The application is in much better shape than the baseline: it builds, the confirmed security holes are closed, every action is audit-logged, and the public pages pass automated WCAG 2.1 AA checks. It is **not** ready to switch on as an official government site, because the things that make an official site safe to *run* are not in place yet: known hosting, backups that have been tested, a security scan of the deployed system, and capacity headroom for launch days. None of these can be verified from this PC.

## Why it was a hard NO-GO at baseline

- **The production build failed (P0-01).** The README's deployment could not have worked.
- **The login lockout could be bypassed by any attacker (P1-01),** and stolen sessions could not be revoked (P1-02).
- **There was no audit trail (P1-03).** For a government publisher, nobody could show who published or deleted what.
- **20 parallel PDF downloads used ~0.7 GB of RAM (P1-04),** on a server documented as having 1 GB.
- **WCAG AA contrast failed on every public page (P1-07).**
- **Launch-day capacity:** a 500-reader burst waited 7–20 s; now p95 122 ms with page caching (P1-09).

All six are **fixed and verified**: 17 unit tests and 38 end-to-end tests pass, and the measurements are in `EVIDENCE.md`.

## Conditions for GO

| # | Condition | Owner | Blocking? |
|---|---|---|---|
| 1 | Get answers from BCC (`deploy/DEPLOY.md` §1): OS and access, background jobs, MySQL version, disk, off-server backup target, TLS/DNS, client-IP header. | BEPRC | **Yes** |
| 2 | Decide how the PDF split runs at BCC. If background work inside the web process is not allowed, or the server has 1 vCPU, move the split into a separate worker (P1-08). | BEPRC approves, dev implements | **Yes**, if BCC restricts it |
| 3 | Deploy to a **staging** copy at BCC over HTTPS with the hardened Nginx config. Run `npm run test:e2e` against staging (not the load tests), and do a **ZAP baseline or the BCC-mandated scan** against staging. | dev + BCC | **Yes** |
| 4 | Schedule `deploy/backup.sh`, copy backups off the server, and **perform one full restore drill** on staging. | dev + BCC | **Yes** |
| 5 | ~~Approve page caching or more processes (P1-09)~~ **Done.** Caching approved and implemented: 500-reader spike p95 122 ms with 0 errors (was 10.2 s). | — | Closed |
| 6 | Create the production admin with a unique 12+ character password, rotate `AUTH_SECRET`, and remove `ADMIN_PASSWORD` from `.env` after seeding. | dev | **Yes** |
| 7 | Upload issues 1 and 2's PDFs to the site instead of Google Drive links (P3-05). | content | No |
| 8 | Set a subscriber data retention period and publish a short privacy note (P2-09). | BEPRC | No (needed soon) |
| 9 | Manual accessibility pass: keyboard-only admin use, screen-reader check of the online reader. | dev/QA | No |
| 10 | Repair or reinstall your local XAMPP MySQL (P1-11). It is your development machine, not production, but it no longer starts. | you | No |

## Residual risks accepted if you go live after the conditions

- CSP still allows inline scripts (P2-06).
- TipTap v2 in the admin editor has a moderate advisory (P2-04); it is admin-only and its output is sanitised on the server.
- Per-IP limits are in memory, per process (P2-05).
- Editors can edit each other's drafts (P3-02).
- Deleting an issue cannot be undone except from backup (P3-04).

## What was not verified

- No OWASP ZAP, Lighthouse, k6 or Semgrep runs (not approved for install). Scripted probes, axe and a Node load script were used instead.
- Performance was measured on a 4-core laptop with the load generator on the same machine, not on BCC hardware.
- HTTPS/TLS, HSTS behaviour and the Nginx configuration were not tested (no TLS locally); the Nginx file is reviewed but not executed.
- The PDF split was **not** re-run end to end after the changes. Its new download guard **was** checked against the real Google Drive link of issue 1: it follows Drive's redirects and returns a valid PDF. Do one test split on staging before the next issue.
