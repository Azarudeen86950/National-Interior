#!/usr/bin/env bash
# Puts the website content from deploy/content/ on the live site: services, projects, hero slides, FAQs,
# process steps, materials, Instagram reels, legal pages, Company & contact settings, and their photos.
#
#   sudo /srv/national-interior/deploy/import_content.sh
#
# Kept as they are: logins, leads, follow-ups, tasks, quotations, invoices, receipts, expenses, the Instagram
# connection, and the live address (address, area, hero location, service area, map links).
# Safe order: backup first -> add photos -> practice run -> asks before the real run. The site keeps running.
# Undo: deploy/restore.sh with the backup files printed at the start.
set -euo pipefail

APP=/srv/national-interior
DIR="$APP/deploy/content"
PY="$APP/backend/.venv/bin/python"

[ -f "$DIR/ni_content.json" ] && [ -f "$DIR/ni_media.tar.gz" ] || { echo "Content files missing in $DIR — run deploy/deploy.sh first."; exit 1; }

echo "1/4  Backup (your undo point)"
sudo -u ni "$APP/deploy/backup.sh"

echo "2/4  Adding photos (nothing is deleted)"
sudo -u ni tar -xzf "$DIR/ni_media.tar.gz" -C "$APP/backend"
chmod -R a+rX "$APP/backend/media"

cd "$APP/backend"
echo "3/4  Practice run — changes nothing"
sudo -u ni env NI_CONTENT="$DIR/ni_content.json" DRY_RUN=1 "$PY" manage.py shell < "$DIR/import_content.py"

read -r -p "Apply this to the live website? Type IMPORT to continue: " answer
[ "$answer" = "IMPORT" ] || { echo "Cancelled. The website content is unchanged (only photo files were added)."; exit 1; }

echo "4/4  Importing"
sudo -u ni env NI_CONTENT="$DIR/ni_content.json" "$PY" manage.py shell < "$DIR/import_content.py"
echo "Open https://azarsnationalinterior.com to check. To undo: $APP/deploy/restore.sh <db_….dump> <media_….tar.gz> (printed in step 1)."
