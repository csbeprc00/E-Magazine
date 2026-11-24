# Technical requirements baseline

Agreed in the discovery interview on 2026-11-24. This is the baseline the audit measured against.

## Confirmed requirements

| # | Area | Requirement |
|---|---|---|
| R1 | Official record | **The PDF is the official publication.** Web text is a reading copy, so editing in place is acceptable; there must be an audit trail of who changed or published what. |
| R2 | People | 1–5 staff use the admin panel. **Only admins publish**; editors prepare drafts. No approval step and no two-factor login for now. |
| R3 | Workflow | The main path is uploading the issue PDF and letting it split into articles; staff correct the items, then publish. About 4 issues a year, ~17–20 items each. |
| R4 | Language | The PDFs are English only (measured: 0 Bengali characters in 112 pages). On `/bn`, an English-only article shows the English text with an "English only" note, marked `lang="en"`. |
| R5 | Subscribers | Collect only, no email sending. Show a consent and purpose notice; remove an address on request (admin delete exists). |
| R6 | Hosting | **BCC / National Data Center, details unknown.** Design for the strictest likely case; list the questions for BCC (`deploy/DEPLOY.md` §1). |
| R7 | Performance | 100 simultaneous readers: p95 < 800 ms and < 1% errors. Also stress to 400, a spike to 500 and a 30-minute endurance test, run only against a local production build. |
| R8 | Accessibility | WCAG 2.1 AA at 360, 768 and 1280 px, on Chromium. |
| R9 | Safety | Git baseline; a backup of the real database before any work; tests only on a separate test database and copied uploads; no destructive operations on real data. |
| R10 | Change authority | Fix directly: security and bug fixes, additive database changes. Ask first: page caching, moving the PDF split out of the web process, dropping or renaming columns, two-factor login, infrastructure changes. |
| R11 | Tools | Install only Playwright (with Chromium) and Vitest. No k6, ZAP, Lighthouse or Semgrep. Use a Node load script and scripted security probes instead, and say so in the report. |

## Assumptions (not confirmed, but relied on)

- One production server (a single Node process behind Nginx with HTTPS) at a `*.gov.bd` address.
- Traffic peaks when an issue is announced (Facebook/WhatsApp sharing); otherwise low.
- Nobody outside BEPRC needs an account.

## Unresolved (decisions needed from BEPRC)

1. BCC hosting details (OS, root access, background jobs, MySQL version, backup target, mandatory vulnerability scan).
2. Whether to approve page caching and/or more server processes to meet R7 with headroom (audit issue P1-09).
3. Whether to approve moving the PDF split into its own worker process (P1-08).
4. How long to keep subscriber data, and whether a privacy page is needed (P2-09).
5. Whether staff need to add or delete single articles by hand (P3-01).
