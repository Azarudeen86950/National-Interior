#!/usr/bin/env bash
# Nightly backup of the database and every uploaded photo/bill. Keeps the last 14 days.
# Runs from the national-interior-backup timer; can also be run by hand: sudo -u ni /srv/national-interior/deploy/backup.sh
set -euo pipefail

APP=/srv/national-interior
DEST=/var/backups/national-interior
KEEP_DAYS=14
STAMP=$(date +%Y-%m-%d_%H%M)

DATABASE_URL=$(grep -E '^DATABASE_URL=' "$APP/backend/.env" | cut -d= -f2-)
mkdir -p "$DEST"

pg_dump --format=custom --no-owner --file="$DEST/db_$STAMP.dump" "$DATABASE_URL"
tar -czf "$DEST/media_$STAMP.tar.gz" -C "$APP/backend" media

find "$DEST" -type f \( -name 'db_*.dump' -o -name 'media_*.tar.gz' \) -mtime +$KEEP_DAYS -delete
echo "Backup saved: $DEST/db_$STAMP.dump and media_$STAMP.tar.gz"
