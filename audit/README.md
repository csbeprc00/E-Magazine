# Production-readiness audit (2026-11-24)

| Read this | For |
|---|---|
| [GO-NO-GO.md](GO-NO-GO.md) | The decision, and what must happen before go-live |
| [ISSUES.md](ISSUES.md) | Every finding, P0–P3, with status and evidence |
| [EVIDENCE.md](EVIDENCE.md) | What was run, phase by phase, with numbers |
| [CHANGES.md](CHANGES.md) | Every changed file and its side effects |
| [REQUIREMENTS.md](REQUIREMENTS.md) | The requirements agreed in the discovery interview |
| [../deploy/DEPLOY.md](../deploy/DEPLOY.md) | Production install, upgrade, backup and restore; questions for BCC |

## Re-running the checks (local PC only, never against the live site)

1. **Test database.** Start a MariaDB/MySQL copy holding `beprc_newsletter_test` on port 3307. The test DB is restored from the backup with the database name changed. `audit/scripts/test-env.sh` holds the test-only settings; edit `UPLOAD_DIR` if your copy of the uploads lives elsewhere.
2. **Prepare the app:**
   ```bash
   . audit/scripts/test-env.sh
   npx prisma migrate deploy
   node audit/scripts/test-accounts.mjs
   ```
   `test-accounts.mjs` refuses to run against any database except `*_test`.
3. **Build and start:**
   ```bash
   npm run build
   node node_modules/next/dist/bin/next start -p 3100
   ```
4. **Tests:**
   ```bash
   npm test
   npm run test:e2e
   ```
5. **Load** (localhost only; the script refuses other hosts):
   ```bash
   node audit/scripts/load.mjs smoke|load|stress|spike|endurance
   ```
   Results are written to `audit/evidence/load/`.
