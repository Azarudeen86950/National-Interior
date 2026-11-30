#!/usr/bin/env bash
# Puts the latest code from GitHub live. Run on the server after every `git push`:
#   sudo /srv/national-interior/deploy/deploy.sh
set -euo pipefail

APP=/srv/national-interior
as_ni() { sudo -u ni -H bash -c "cd $APP && $1"; }

echo "→ Backing up first"
sudo -u ni "$APP/deploy/backup.sh"

echo "→ Fetching the latest code"
as_ni "git pull --ff-only"

echo "→ Backend: packages, database changes, admin files"
as_ni "backend/.venv/bin/pip install --quiet -r backend/requirements.txt"
as_ni "cd backend && DJANGO_SETTINGS_MODULE=config.settings.prod .venv/bin/python manage.py migrate --noinput"
as_ni "cd backend && DJANGO_SETTINGS_MODULE=config.settings.prod .venv/bin/python manage.py collectstatic --noinput --verbosity 0"
as_ni "cd backend && DJANGO_SETTINGS_MODULE=config.settings.prod .venv/bin/python manage.py check --deploy --fail-level ERROR"

echo "→ Frontend: building the website"
as_ni "cd frontend && npm ci --no-audit --no-fund --loglevel=error && npm run build"

echo "→ Restarting"
systemctl restart national-interior
nginx -t && systemctl reload nginx

sleep 2
HOST=$(grep -E '^DJANGO_ALLOWED_HOSTS=' "$APP/backend/.env" | cut -d= -f2- | cut -d, -f1)
code=$(curl -s -o /dev/null -w "%{http_code}" -H "Host: $HOST" --unix-socket /run/national-interior/gunicorn.sock http://localhost/api/v1/website/settings/ || true)
if [ "$code" = "200" ]; then echo "✓ Live — API answered 200"; else echo "✗ API answered $code — check: journalctl -u national-interior -n 50"; exit 1; fi
