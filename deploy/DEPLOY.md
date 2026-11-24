# Deploying to production (BCC / National Data Center)

This guide adds to the README. Its rules replace the README's wherever they conflict.

## 1. Questions to settle with BCC before go-live

| # | Ask BCC | Why it matters |
|---|---|---|
| 1 | Do we get a Linux VM with SSH/sudo, or managed hosting? Which OS? | The app needs Node.js 22.13+ running permanently (PM2 or systemd) behind Nginx. |
| 2 | Are long-running background jobs allowed? What CPU and RAM do we get? | The PDF split renders 56 page images inside the app process. Plan on **2 vCPU / 2 GB RAM** at minimum. |
| 3 | Which MySQL / MariaDB version? Managed or on the VM? Who takes database backups? | Requires **MySQL 8.0+ or MariaDB 10.11+** with `utf8mb4`. MariaDB 10.4 (XAMPP) is end-of-life. |
| 4 | How much disk, and is there an off-server backup target? | Each issue adds about 70 MB of PDF plus page images. Backups must leave the server. |
| 5 | Who issues TLS certificates and DNS for `newsletter.eprc.gov.bd`? | HTTPS is required; login cookies are `Secure`. |
| 6 | Is a vulnerability scan (for example ZAP or Nessus) required before go-live? | This audit did **not** run ZAP; see `audit/GO-NO-GO.md`. |
| 7 | Can the server reach `drive.google.com` (outbound HTTPS)? | Needed only for issues whose PDF is a Google Drive link. Uploading the PDF avoids this. |
| 8 | Is a WAF or reverse proxy in front of our VM? Which header carries the client IP? | The app reads `X-Real-IP`. If BCC's proxy sets a different header, Nginx must pass it on as `X-Real-IP`. |

## 2. First installation

```bash
# database (MySQL 8 / MariaDB 10.11+)
CREATE DATABASE beprc_newsletter CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'beprc'@'localhost' IDENTIFIED BY '<long random password>';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES, DROP ON beprc_newsletter.* TO 'beprc'@'localhost';

# app
cp .env.example .env    # set DATABASE_URL, a NEW AUTH_SECRET, SITE_URL, UPLOAD_DIR (outside the code folder), ADMIN_* (12+ char password)
npm ci
npm run db:migrate      # creates all tables from prisma/migrations (do NOT use db:push on the live server)
npm run db:seed         # first admin, settings, starting issues
npm run build           # type-checks, then builds
pm2 start deploy/ecosystem.config.cjs && pm2 save && pm2 startup
```

Then install `deploy/nginx.conf.example`, schedule `deploy/backup.sh` (see the comments inside it), and point an uptime monitor at `https://<domain>/api/health`.

## 3. Upgrading a database that was created with `db push` (for example the existing XAMPP database)

```bash
npx prisma migrate resolve --applied 0_init   # tells Prisma the existing tables match the baseline
npm run db:migrate                            # applies only the new, additive migration(s)
npx prisma migrate status                     # must say "Database schema is up to date"
```

This upgrade only **adds** three columns to `User` and a new `AuditLog` table. It changes or drops nothing.

**Side effect:** everyone has to log in again once after the upgrade, because old session cookies have no session version.

## 4. Every later update

```bash
git pull && npm ci && npm run db:migrate && npm run build && pm2 restart beprc-newsletter
```

## 5. Restoring from backup (practise this once before go-live)

```bash
pm2 stop beprc-newsletter
gunzip -c /var/backups/beprc-newsletter/db/beprc_newsletter-<STAMP>.sql.gz | mysql beprc_newsletter
rsync -a --delete /var/backups/beprc-newsletter/uploads/<STAMP>/ "$UPLOAD_DIR/"
pm2 start beprc-newsletter && curl -fsS https://<domain>/api/health
```

Targets to agree with management:
- **RPO** (the most data you can lose): 24 hours with nightly backups.
- **RTO** (time to get the site back): about 1 hour with the steps above, on the same server.
