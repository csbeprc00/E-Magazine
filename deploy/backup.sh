#!/usr/bin/env bash
# Nightly backup of the BEPRC e-Newsletter: database dump + uploads folder, kept for RETAIN_DAYS.
# Schedule with cron, e.g.:   15 2 * * *  /opt/beprc-newsletter/deploy/backup.sh >> /var/log/beprc-backup.log 2>&1
# Copy BACKUP_DIR to a second location (another server / BCC backup service) — a backup on the same
# disk does not survive a disk failure.
#
# Database credentials are read from ~/.my.cnf (chmod 600), never from the command line:
#   [client]
#   user=beprc_backup
#   password=...
set -euo pipefail

DB_NAME="${DB_NAME:-beprc_newsletter}"
UPLOAD_DIR="${UPLOAD_DIR:-/var/www/beprc-newsletter-uploads}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/beprc-newsletter}"
RETAIN_DAYS="${RETAIN_DAYS:-30}"
STAMP="$(date +%Y-%m-%d_%H%M)"

mkdir -p "$BACKUP_DIR/db" "$BACKUP_DIR/uploads"
umask 077

# 1. database (consistent snapshot without locking readers)
mysqldump --single-transaction --routines --default-character-set=utf8mb4 "$DB_NAME" | gzip -9 > "$BACKUP_DIR/db/$DB_NAME-$STAMP.sql.gz"
gzip -t "$BACKUP_DIR/db/$DB_NAME-$STAMP.sql.gz"

# 2. uploads: incremental snapshot (unchanged files are hard links to the previous snapshot)
LAST="$(ls -1d "$BACKUP_DIR"/uploads/*/ 2>/dev/null | tail -n 1 || true)"
rsync -a --delete ${LAST:+--link-dest="$LAST"} "$UPLOAD_DIR/" "$BACKUP_DIR/uploads/$STAMP/"

# 3. retention
find "$BACKUP_DIR/db" -name '*.sql.gz' -mtime +"$RETAIN_DAYS" -delete
find "$BACKUP_DIR/uploads" -mindepth 1 -maxdepth 1 -type d -mtime +"$RETAIN_DAYS" -exec rm -rf {} +

echo "$(date -Is) backup ok: db $(du -h "$BACKUP_DIR/db/$DB_NAME-$STAMP.sql.gz" | cut -f1), uploads snapshot $STAMP"
