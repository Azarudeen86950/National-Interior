#!/usr/bin/env bash
# Restores the database (and optionally the photos) from a backup made by backup.sh.
#   sudo /srv/national-interior/deploy/restore.sh /var/backups/national-interior/db_2026-12-01_0230.dump [media_….tar.gz]
# Everything in the live database is replaced, so a fresh backup is taken first.
set -euo pipefail

APP=/srv/national-interior
DB_FILE=${1:?Usage: restore.sh db_YYYY-MM-DD_HHMM.dump [media_YYYY-MM-DD_HHMM.tar.gz]}
MEDIA_FILE=${2:-}

read -r -p "This replaces the live database with $DB_FILE. Type RESTORE to continue: " answer
[ "$answer" = "RESTORE" ] || { echo "Cancelled."; exit 1; }

sudo -u ni "$APP/deploy/backup.sh"
DATABASE_URL=$(grep -E '^DATABASE_URL=' "$APP/backend/.env" | cut -d= -f2-)

systemctl stop national-interior
sudo -u ni pg_restore --clean --if-exists --no-owner --dbname="$DATABASE_URL" "$DB_FILE"
if [ -n "$MEDIA_FILE" ]; then
  rm -rf "$APP/backend/media"
  sudo -u ni tar -xzf "$MEDIA_FILE" -C "$APP/backend"
fi
systemctl start national-interior
echo "Restored. Open the website to check."
