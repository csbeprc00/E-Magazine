# What changed, and side effects

All changes are on branch `audit/production-readiness` (baseline commit `a95e769`). Run `git diff a95e769` for the full diff.

## Behaviour changes you will notice

| Change | Side effect / what to do |
|---|---|
| **Sessions have a version** (`User.sessionVersion`). | After deploying, **everyone must log in again once**. Log out now logs you out on **all devices**. Changing a password keeps the current device logged in and logs out the others. Disabling a user or changing their role logs them out immediately. |
| **Account lockout is stored in the database.** | 5 wrong passwords lock that account for 15 minutes. This also happens when someone else is guessing; the audit log shows `login.locked`. An admin resetting the password clears the lock. |
| **Nginx must send `X-Real-IP`.** | Without it every visitor looks like `unknown` and they share one rate limit. `deploy/nginx.conf.example` and the README are updated. |
| **New passwords need 12+ characters** (max 72). | Existing passwords keep working until they are changed. |
| **Theme colours are darkened automatically for contrast.** | Green is darker on the public site: brand `#00A63E` is shown as `#008030`, the dark green `#008532` as `#00722b`, and red `#ED3131` as `#d62c2c`. The colours stored in Settings are unchanged; only what is shown is adjusted. |
| **Security headers, including CSP.** | Pictures may come from any https site; frames only from this site and Google Drive. A future embed from another site (for example YouTube) must be added to `frame-src` in `next.config.ts`. |
| **Bots and link previewers don't count as views.** | "Most read" numbers grow more slowly, but more honestly. |
| **Outside PDF and image links** must be https on port 443 to a public address, under 100 MB (PDF) or 10 MB (image). | Google Drive links keep working. Links to servers inside the BEPRC/BCC network are refused. |
| **The editor cannot reorder published items** (server-side). | Matches the rule that only admins change what the public sees. |
| **New admin pages:** Audit log (admins only). **New endpoint:** `/api/health`. | — |
| **`npm run build` type-checks first.** | Builds fail on type errors instead of shipping them. |

### Page caching (approved 2026-11-24)

| Change | Side effect / what to do |
|---|---|
| **Public pages are cached for 1 hour**, and every admin save clears the cache. | Publishing, re-uploading, editing and Settings changes show immediately. The "Most read" list and issues scheduled for a future time can lag by up to an hour. If the database is briefly down, readers keep getting the last good copy. |
| **The admin Preview buttons use draft mode** (`/api/admin/preview`). | Clicking Preview turns preview on **for that browser only**; a yellow bar with **Exit preview** appears on the public site. Old `?preview=1` links no longer show drafts. |
| **A finished PDF split clears the cache** when the admin's issue page shows it as done. | If the admin closes that page before the split ends, the new items appear within the hour (or press **Publish all**, which also clears the cache). |
| **Views are counted by the reader's browser** (`/api/views`). | Readers with JavaScript turned off are not counted. |
| **Issue search/filter (`?q=`, `?cat=`)** is answered by an uncached copy of the issue page (internal address `.../search`). | Article slugs `search` and `read` are reserved (renamed automatically). |
| **The public site and the admin panel have separate root layouts**; there is a global 404 page. | `<html lang>` is `bn` or `en` without reading request headers. |
| `NEXT_DIST_DIR` (optional) sets the build folder. | Lets a test build run beside `npm run dev`. |

## Files

**New:**
- `src/lib/`: `audit-log.ts`, `client-ip.ts`, `contrast.ts`, `range.ts`, `rate-limit.ts`, `safe-fetch.ts`
- `src/app/admin/(panel)/audit/page.tsx`
- `src/app/api/health/route.ts`
- `prisma/migrations/*`
- `deploy/*`
- `tests/*`
- `playwright.config.ts`, `vitest.config.mts`
- `audit/*`

**Changed:**

| File | Why |
|---|---|
| `src/app/[lang]/issues/[slug]/[article]/page.tsx`, `src/app/[lang]/issues/[slug]/page.tsx`, `src/app/sitemap.ts` | P0 type errors and null crash; English-only note and `lang`; bot filter on views |
| `src/app/admin/actions.ts` | Login hardening, audit log calls, session revocation, password policy, move-permission check |
| `src/lib/auth.ts`, `src/lib/jwt.ts` | Session version; HS256 pinned |
| `src/app/uploads/[...path]/route.ts` | Streaming, Range, ETag, HEAD |
| `next.config.ts` | Security headers; `poweredByHeader: false` |
| `src/lib/queries.ts` | Lean article query plus `cache()`; id-first sorting for search and "Most read" |
| `src/lib/newsletter/job.ts`, `src/lib/share-card.ts` | Safe outbound fetch |
| `src/lib/public-actions.ts`, `src/components/SubscribeForm.tsx` | Client IP, bounded limiter, consent text, "busy" message, overflow |
| `src/app/[lang]/layout.tsx`, `src/app/globals.css`, `src/components/ShareButtons.tsx`, `src/components/ArticleTools.tsx`, `src/app/[lang]/issues/[slug]/read/page.tsx`, `src/app/admin/login/LoginForm.tsx` | WCAG fixes |
| `src/app/admin/(panel)/layout.tsx`, `src/app/admin/(panel)/users/page.tsx`, `src/components/admin/CreateUserForm.tsx`, `src/components/admin/PasswordForm.tsx` | Audit log link, `<main>` landmark, 12-character hints |
| `src/app/api/admin/subscribers/route.ts`, `src/app/api/admin/upload/route.ts` | Audit logging of export and upload |
| `prisma/schema.prisma` | Added `User.failedLogins`, `User.lockedUntil`, `User.sessionVersion` and the `AuditLog` model. Most of the diff is `prisma format` re-aligning columns. |
| `prisma/seed.mjs` | Refuses the example admin password in production |
| `package.json`, `package-lock.json` | Next 15.5.29; dev dependencies `vitest`, `@playwright/test`, `@axe-core/playwright`; scripts `test`, `test:e2e`, `typecheck`; `build` type-checks |
| `README.md`, `.gitignore` | Deployment corrections; secrets and logs kept out of Git |

## Environment changes made on this PC

| What | Where | Undo |
|---|---|---|
| Git repository + branch `audit/production-readiness` | project folder | — (keep) |
| Backup of the real database (510 KB) | `D:\Beprc_Ali\backups\beprc_newsletter-2026-11-24-preaudit.sql` | Keep it. |
| Test copy of MySQL data, uploads, logs | `D:\Beprc_Ali\audit-work\` (~300 MB) | Delete the folder when done. Nothing else uses it. |
| Playwright Chromium | `%LOCALAPPDATA%\ms-playwright` (~300 MB on C:) | `npx playwright uninstall --all` |
| npm dev dependencies | `node_modules` | `npm uninstall vitest @playwright/test @axe-core/playwright` |

Your XAMPP MySQL data folder (`C:\xampp\mysql\data`) was **only read** (copied). It was never started or modified by this audit; it already failed to start before the audit.
