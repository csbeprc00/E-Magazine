# BEPRC e-Newsletter (Energized Bangladesh)

A bilingual (বাংলা / English) e-newsletter website for BEPRC with a login-protected admin panel, on one domain.

```
https://newsletter.your-domain.gov.bd/bn                       → main page (latest issue + all issues)
https://newsletter.your-domain.gov.bd/bn/issues/<issue>        → one issue (version): cover, PDF, editorial board, article list
https://newsletter.your-domain.gov.bd/bn/issues/<issue>/<item> → one article: author, publication date, share buttons
https://newsletter.your-domain.gov.bd/en/...                   → same pages in English
https://newsletter.your-domain.gov.bd/admin                    → admin panel (login required)
```

## Features

**Public site** (no login)
- **Main page**: latest issue highlighted with its article list, *Most read* articles, archive of all issues (V1, V2, V3 …) as cover cards, email subscribe box
- **Issue page**: cover, volume/issue/period, publication date, page count, *Read online* (inside the site) and *Download PDF*, editorial board, share buttons, blog-style article cards with section and reading time
- **Online reader**: the full issue PDF inside the website, with full-screen and download buttons
- **Article page**: section, title, author, publication date, reading time, issue link, full text with images, share buttons (Facebook, X, LinkedIn, WhatsApp, email, copy link), text size A−/A+, print, previous/next article
- **Articles & search**: latest articles, search box, filter by section (Message, Editorial, Research, Feature, News, Events, Interview, Innovation)
- Bangla/English switch on every page (English falls back to Bangla when an article has no English text)
- Google-ready: page titles and descriptions, social share previews, `NewsArticle` structured data, `/sitemap.xml`, `/robots.txt`, RSS feed (`/bn/feed.xml`, `/en/feed.xml`)
- BEPRC theme colors and logo (editable in Settings), mobile friendly, back-to-top button, print-friendly article pages, keyboard “skip to content” link

**Admin panel** (`/admin`)
- **Dashboard**: counts, drafts waiting, total views, subscribers, recently edited, most read, step-by-step publishing guide
- **Issues**: cover upload, PDF upload (or a Google Drive link), editorial board, draft/publish, scheduled publication date, **Preview** before publishing
- **Articles**: Bangla and English tabs, Word-like editor (headings, bold, lists, quotes, links, images), summary, author, section, main image, ↑ ↓ ordering inside the issue, **Preview** before publishing
- **Subscribers**: list, search, remove, download as Excel/CSV (Bangla names stay readable)
- **Settings**: site title, organisation, intro line, logo, default editorial board, address, phone, email, Facebook/YouTube/LinkedIn links, footer, show/hide main page sections, theme colors
- **Users**: Admin and Editor roles, add users, change role, reset password, disable/enable; everyone can change their own password
- Editors write and preview drafts; only admins publish, change settings and manage users

Security: passwords hashed with bcrypt (12+ characters for new passwords), signed http-only session cookie (8 hours, ended everywhere on logout or password change), login lockout after 5 failed attempts per account and per address, audit log of all admin actions, security headers (CSP, HSTS), uploads checked by file type and content, article HTML cleaned before it reaches the public site, admin pages hidden from search engines, spam trap and rate limit on the subscribe form.

## E-paper: split a newsletter PDF into items

Each issue can be split automatically into its items (articles), so readers open one item at a time, read its text, see its original pages and share it.

1. Admin → **Issues & articles** → open an issue (or create one) → add the PDF (upload, or paste the Google Drive link — the file must be shared as “Anyone with the link”) → **Save**.
2. In the box **Split the PDF into items (e-paper)** click **Split PDF into items**. Keep “Make page images” ticked.
3. Wait 2–4 minutes; the box shows the progress. The splitter reads the newsletter's *Table of Contents* page, so every item gets its title, section (Opinion, Special Article …), page range, full text and a picture of its first page. Page images are also made for the online reader.
4. Check the items (open any item to edit its title, section, pages or text), then **Publish all** (or tick “Publish items straight away” before splitting).

“Split again” replaces only the items from the previous split; articles typed in by hand are kept.

Public pages:
- **Issue page** – cover, read full issue, download, share the whole issue, and a card for every item with filters by section.
- **Item page** – “Read article” (text, text size, print) and “Original pages” (page images), share this item, previous/next item.
- **Online reader** – all pages as images with a clickable contents list.

Likes and comments are planned for the next phase.

**After updating the project files** (for example after this feature was added): stop the website, double-click `update-project.bat` (installs the new PDF package and adds the new database columns), then start the website again.

## Tech stack

Next.js 15 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · Prisma 6 · MySQL 8 (or MariaDB 10.4+) · TipTap editor · pdf.js (PDF splitting and page images)

## Quick start on a Windows PC (for testing)

1. Install **Node.js 22 LTS** from https://nodejs.org (accept the defaults).
2. Install **XAMPP** from https://www.apachefriends.org, open the XAMPP Control Panel and click **Start** next to **MySQL**.
3. Open http://localhost/phpmyadmin → **New** → database name `beprc_newsletter`, collation **utf8mb4_unicode_ci** → **Create**.
4. In this folder, double-click **`setup-windows.bat`** (one time only; needs internet). It installs everything, creates the tables and the first admin.
5. Double-click **`start-dev.bat`**. The site opens at http://localhost:3000 and the admin panel is at http://localhost:3000/admin
   - Email: `admin@eprc.gov.bd` · Password: `ChangeMe@123` (change it under *My account*)

`setup-windows.bat` creates the `.env` settings file from `local-settings.env.txt`, which is already set up for XAMPP (user `root`, no password). If your MySQL has a password, edit the `DATABASE_URL` line in `.env` (or in `local-settings.env.txt` before the first setup).

---

The steps below are for the **live server**.

## Requirements on the server

- Node.js 22.13 or newer (needed by the PDF splitter)
- MySQL 8 / MariaDB 10.6+
- Nginx (or Apache) in front, with HTTPS
- About 1 GB RAM; disk space for uploaded PDFs and images

## 1. Create the database

```sql
CREATE DATABASE beprc_newsletter CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'beprc'@'localhost' IDENTIFIED BY 'a-strong-password';
GRANT ALL PRIVILEGES ON beprc_newsletter.* TO 'beprc'@'localhost';
FLUSH PRIVILEGES;
```

`utf8mb4` is required for Bangla text.

## 2. Configure

```bash
cp .env.example .env      # on the server; on Windows the ready-made .env is for local testing
```

Edit `.env` (use new values on the server — never reuse the local `AUTH_SECRET`):

| Variable | What to put |
|---|---|
| `DATABASE_URL` | `mysql://beprc:a-strong-password@localhost:3307/beprc_newsletter` |
| `AUTH_SECRET` | a long random string — `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `SITE_URL` | the public address, e.g. `https://newsletter.eprc.gov.bd` (no trailing slash) |
| `UPLOAD_DIR` | where uploads are stored, e.g. `/var/www/beprc-newsletter-uploads` (keep it outside the code folder) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` | the first admin account |

## 3. Install, create tables, add starting data

```bash
npm install
npm run db:migrate  # creates the tables from prisma/migrations (use this, not db:push, on the server)
npm run db:seed     # adds the first admin, default settings,
                    # the 3 existing issues and 1 sample article
```

The seed is safe to run again; it never overwrites existing data.

## 4. Try it locally

```bash
npm run dev
```

Open http://localhost:3000 (redirects to `/bn`) and http://localhost:3000/admin.

## 5. Run in production

```bash
npm run build
npm install -g pm2
PORT=3000 pm2 start npm --name beprc-newsletter -- start
pm2 save && pm2 startup                              # restart automatically after a reboot
```

### Nginx

A complete, hardened example is in `deploy/nginx.conf.example`, and the full production guide (BCC questions, upgrades, restore) is in `deploy/DEPLOY.md`.

```nginx
server {
    listen 443 ssl http2;
    server_name newsletter.eprc.gov.bd;

    # ssl_certificate / ssl_certificate_key … (e.g. from certbot)

    client_max_body_size 110M;   # allows PDF uploads up to 100 MB

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;          # REQUIRED: used for login lockout and rate limits
        proxy_set_header X-Forwarded-For $remote_addr;    # replace, never append, what the visitor sent
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
server {
    listen 80;
    server_name newsletter.eprc.gov.bd;
    return 301 https://$host$request_uri;
}
```

### Updating to a new version of the code

```bash
git pull            # or copy the new files
npm install
npm run db:migrate  # applies any new database migrations (never drops data)
npm run build
pm2 restart beprc-newsletter
```

### Backups

Use `deploy/backup.sh` (nightly database dump plus uploads snapshot, 30-day retention) from cron, copy the backups off the server, and practise a restore once (see `deploy/DEPLOY.md`).

Back up two things regularly: the MySQL database (`mysqldump beprc_newsletter > backup.sql`) and the `UPLOAD_DIR` folder.

## 6. Link it from eprc.gov.bd

On the eprc.gov.bd newsletter page (the National Portal static page), add a link or button to `https://newsletter.eprc.gov.bd/bn` (Bangla page) and `/en` (English page). You can keep the cover cards built earlier and point their links to the issue pages here, e.g. `https://newsletter.eprc.gov.bd/bn/issues/volume-01-issue-03`.

## 7. After going live

1. Log in at `/admin` with the seed admin and **change the password** (My account).
2. **Settings** → check site title, editorial board, footer, colors.
3. Open Issue 03 → delete the *Sample article* → add the real articles (one per item in the newsletter).
4. Add editor accounts in **Users**.
5. Submit `https://<your domain>/sitemap.xml` in Google Search Console so Google finds the articles faster.

## Publishing a new issue (day-to-day)

1. Admin → **Issues & articles** → **+ New issue** → fill in details, upload the cover and PDF, keep status *Draft*, save.
2. **+ Add article** for each item in the newsletter (editors can do this too).
3. When everything is ready, set the issue and its articles to *Published*. It becomes the *Latest Issue* on the main page automatically.

## Project structure

```
prisma/schema.prisma          database tables (User, Setting, Issue, Article)
prisma/seed.mjs               first admin, settings, existing issues
src/middleware.ts             protects /admin, redirects / → /bn
src/app/[lang]/…              public pages (main, issue, reader, article, search, RSS)
src/app/admin/…               admin panel pages and server actions (actions.ts)
src/app/api/admin/upload      file upload endpoint (logged-in users only)
src/app/api/admin/subscribers subscriber list download (admins only)
src/lib/categories.ts         article sections — add or rename sections here
src/app/uploads/[...path]     serves uploaded files from UPLOAD_DIR
src/app/sitemap.ts, robots.ts search engine files
src/components/…              shared UI (share buttons, cards, admin forms, editor)
src/lib/…                     database, auth, settings, translations, helpers
```

## Troubleshooting

- **“AUTH_SECRET must be set”** — add a random string of at least 32 characters to `.env`, then rebuild and restart.
- **Bangla shows as ????** — the database was not created with `utf8mb4`; recreate it as in step 1.
- **Upload fails for large PDFs** — raise `client_max_body_size` in Nginx.
- **Cover from Google Drive doesn’t show** — Drive links work for PDFs, but for covers upload the image file instead.
- **`setup-windows.bat` says “Can't reach database server”** — start MySQL in the XAMPP Control Panel and check the database name in `.env`.
- **`'npm' is not recognized`** — install Node.js, then close and reopen the window (or restart the PC).
- **Online reader is blank for Google Drive PDFs** — the Drive file must be shared as “Anyone with the link”. Uploading the PDF to the site avoids this.
- **Logged out right after login on HTTP** — the session cookie is `secure` in production; serve the site over HTTPS.
