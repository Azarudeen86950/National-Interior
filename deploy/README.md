# Hosting on a Hostinger KVM VPS with a GoDaddy domain

This puts the website, admin panel and API on one server, under your domain, with HTTPS.

```
Visitor ──https──▶ Nginx ─┬─ /            → the React site (frontend/dist)
                          ├─ /media/      → uploaded photos & bills (backend/media, on the VPS disk)
                          ├─ /static/     → Django admin files
                          └─ /api/        → Django (gunicorn) ──▶ PostgreSQL
```

**Uploaded photos live on the VPS disk** in `/srv/national-interior/backend/media/`. They survive restarts and
redeploys, Nginx serves them directly, and the nightly backup (step 11) copies them along with the database.
They are not in git, so photos you upload on your own computer don't move to the server by themselves (step 6 shows how to copy them).

Throughout, replace:
- `yourdomain.com` with your domain (for example `nationalinterior.in`)
- `VPS_IP` with your server's IP address (Hostinger panel → VPS → Overview)

Every command runs on the VPS unless the step says **on your computer**.

---

## 1. Point the GoDaddy domain at the VPS

GoDaddy → **My Products** → your domain → **DNS** (Manage DNS):

| Type | Name | Value | TTL |
|---|---|---|---|
| A | `@` | `VPS_IP` | 1 hour |
| A | `www` | `VPS_IP` | 1 hour |

- Edit the existing `@` A record (GoDaddy's "Parked" one) instead of adding a second `@` record.
- If there is a `www` CNAME, delete it before adding the `www` A record.
- Turn off **Domain forwarding** if it is on.

DNS takes from a few minutes to a few hours to reach everyone. To check it **on your computer**: `nslookup yourdomain.com` should show `VPS_IP`.

## 2. Set up the VPS

In Hostinger's VPS panel, choose the **Ubuntu 24.04** operating system (plain, no control panel). Then **on your computer**:

```bash
ssh root@VPS_IP
```

On the VPS:

```bash
apt update && apt -y upgrade
timedatectl set-timezone Asia/Kolkata

# Firewall: SSH and web only
ufw allow OpenSSH && ufw allow 'Nginx Full' 2>/dev/null || ufw allow 80,443/tcp
ufw --force enable

# Packages: Python, Nginx, HTTPS certificates, git, and the font that prints ₹ on PDFs
apt -y install python3-venv python3-dev nginx certbot python3-certbot-nginx git curl fonts-dejavu-core

# PostgreSQL 17 (the same version as your computer, so your database copies across cleanly)
apt -y install postgresql-common
/usr/share/postgresql-common/pgdg/apt.postgresql.org.sh -y
apt -y install postgresql-17

# Node.js 22 (builds the website)
curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
apt -y install nodejs

# The user the site runs as, and the folders it needs
adduser --system --group --home /home/ni --shell /bin/bash ni
usermod -aG www-data ni
mkdir -p /srv/national-interior /var/backups/national-interior
chown ni:www-data /srv/national-interior
chown ni:ni /var/backups/national-interior && chmod 700 /var/backups/national-interior
```

## 3. Create the database

```bash
DB_PASS=$(python3 -c "import secrets; print(secrets.token_urlsafe(24))"); echo "Database password: $DB_PASS"
sudo -u postgres psql -c "CREATE ROLE national_interior LOGIN PASSWORD '$DB_PASS';"
sudo -u postgres psql -c "CREATE DATABASE national_interior OWNER national_interior;"
```

Keep the printed password; it goes into `.env` in step 5.

## 4. Get the code from GitHub

The repository is `KhaleefZ/National-Interior`. If it is private, give the server read-only access with a deploy key:

```bash
sudo -u ni ssh-keygen -t ed25519 -N "" -f /home/ni/.ssh/id_ed25519 -C "national-interior-vps"
cat /home/ni/.ssh/id_ed25519.pub
```

GitHub → the repository → **Settings → Deploy keys → Add deploy key** → paste the key, leave "Allow write access" **off**. Then:

```bash
sudo -u ni git clone git@github.com:KhaleefZ/National-Interior.git /srv/national-interior
```

(Answer `yes` to the GitHub host-key question.)

## 5. Configure and install the backend

```bash
cd /srv/national-interior/backend
sudo -u ni cp .env.production.example .env
sudo -u ni nano .env
```

In `.env`, fill in:
- `DJANGO_SECRET_KEY` — make one with `python3 -c "import secrets; print(secrets.token_urlsafe(50))"`
- `DJANGO_ALLOWED_HOSTS` and `CSRF_TRUSTED_ORIGINS` — your domain
- `DATABASE_URL` — the password from step 3

Then:

```bash
sudo chmod 600 .env
sudo -u ni python3 -m venv .venv
sudo -u ni .venv/bin/pip install --upgrade pip
sudo -u ni .venv/bin/pip install -r requirements.txt
sudo -u ni .venv/bin/python manage.py migrate
sudo -u ni .venv/bin/python manage.py collectstatic --noinput
```

## 6. Put your content in the database

Choose **one**.

**A. Copy the database from your computer (recommended).** This keeps everything you have set up: company details, services, FAQs, hero slides, legal pages, accounts settings and your admin login with its current password.

**On your computer:**
```bash
pg_dump --format=custom --no-owner --no-acl -h localhost -U postgres national_interior > national_interior.dump
scp national_interior.dump root@VPS_IP:/tmp/
# Only if you have uploaded photos on your computer:
scp -r /Volumes/AI/dev/National-Interior/backend/media root@VPS_IP:/tmp/media
```

**On the VPS:**
```bash
DATABASE_URL=$(grep -E '^DATABASE_URL=' /srv/national-interior/backend/.env | cut -d= -f2-)
sudo -u ni pg_restore --clean --if-exists --no-owner --dbname="$DATABASE_URL" /tmp/national_interior.dump
cd /srv/national-interior/backend && sudo -u ni .venv/bin/python manage.py migrate
# Only if you copied photos:
cp -r /tmp/media/. /srv/national-interior/backend/media/ && chown -R ni:www-data /srv/national-interior/backend/media
rm -rf /tmp/national_interior.dump /tmp/media
```

**B. Start fresh** with the starter content from the company sheet and a new owner login:
```bash
cd /srv/national-interior/backend
sudo -u ni .venv/bin/python manage.py seed_national --owner-email you@yourdomain.com
```
It prints the owner password once. Write it down, then change it under **My profile** after logging in.

## 7. Build the website and start everything

```bash
cd /srv/national-interior/frontend
sudo -u ni npm ci && sudo -u ni npm run build

# Photos must be readable by Nginx
sudo -u ni mkdir -p /srv/national-interior/backend/media
chmod 755 /srv /srv/national-interior /srv/national-interior/backend /srv/national-interior/frontend
chmod -R a+rX /srv/national-interior/backend/media /srv/national-interior/backend/staticfiles /srv/national-interior/frontend/dist

# Django service + nightly backup + daily Instagram refresh
cp /srv/national-interior/deploy/*.service /srv/national-interior/deploy/*.timer /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now national-interior national-interior-backup.timer national-interior-instagram.timer

# Nginx
sed "s/yourdomain.com/YOURREALDOMAIN.com/g" /srv/national-interior/deploy/nginx.conf > /etc/nginx/sites-available/national-interior
ln -sf /etc/nginx/sites-available/national-interior /etc/nginx/sites-enabled/national-interior
rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx
```

(Type your real domain in place of `YOURREALDOMAIN.com` in the `sed` line.)

Open `http://yourdomain.com`. The site should load.

## 8. Turn on HTTPS

Once the domain points at the VPS (step 1):

```bash
certbot --nginx -d yourdomain.com -d www.yourdomain.com --redirect -m you@yourdomain.com --agree-tos -n
```

Certbot installs a free certificate, switches the site to `https://`, and renews it automatically.

After a few days of HTTPS working, set `SECURE_HSTS_SECONDS=31536000` in `.env` and run `systemctl restart national-interior`. This makes browsers always use HTTPS for your domain.

## 9. Check that it works

- `https://yourdomain.com`: the website loads, and the footer links (Privacy policy, Terms & conditions) open.
- `https://yourdomain.com/admin`: log in.
  - Upload a photo in Website → Services. It should show on the Services page.
  - Open a quotation PDF. The ₹ sign should print.
- Send the contact form once. The enquiry should appear in Leads.
- `https://yourdomain.com/sitemap.xml` lists the pages with `https://yourdomain.com/...` links, and `/robots.txt` ends with the sitemap's address. If the links show a different domain, check `SITE_URL` in `.env`.
- Add the site to [Google Search Console](https://search.google.com/search-console) and submit `https://yourdomain.com/sitemap.xml` under Sitemaps.

## 10. Updating the site later

**On your computer:** commit and `git push` as usual. Then:

```bash
ssh root@VPS_IP
/srv/national-interior/deploy/deploy.sh
```

`deploy.sh` does the whole update and prints `✓ Live` when done:
- takes a backup first;
- pulls the new code;
- installs new packages and applies database changes;
- rebuilds the website and restarts the API.

Uploaded photos and the database are never touched by an update.

### Copying the website content from your computer

`deploy/content/` holds a copy of the website content made on your computer: services, projects, hero slides, FAQs, process steps, materials, Instagram reels, legal pages, Company & contact settings, and the photos they use. To put it on the live site:

```bash
ssh root@VPS_IP
/srv/national-interior/deploy/deploy.sh            # pulls the latest content package
/srv/national-interior/deploy/import_content.sh    # backup → photos → practice run → asks before importing
```

It keeps logins, leads, quotations, invoices and the live address, and the site stays up throughout. To undo, run `restore.sh` with the backup files printed at the start.

To refresh the package after editing content on your computer, run `.venv/bin/python manage.py shell < ../deploy/content/export_content.py` inside `backend/`, then commit and push.

## 11. Backups

- **Nightly at 02:30:** the database and all uploaded photos go to `/var/backups/national-interior/` (14 days are kept). Run one any time with `sudo -u ni /srv/national-interior/deploy/backup.sh`.
- **Keep a copy off the server.** A backup on the same VPS won't help if the VPS itself is lost. Copy the folder down regularly. **On your computer:**
  `scp -r root@VPS_IP:/var/backups/national-interior ./vps-backups`
- Also turn on **Hostinger's weekly VPS backups/snapshots** in the VPS panel.
- **Restore:** `/srv/national-interior/deploy/restore.sh /var/backups/national-interior/db_….dump /var/backups/national-interior/media_….tar.gz`. It asks you to type RESTORE, and takes a fresh backup before replacing anything.

## Troubleshooting

| Problem | Command |
|---|---|
| API errors / "something went wrong" | `journalctl -u national-interior -n 100 --no-pager` |
| Site won't load | `nginx -t` and `tail -50 /var/log/nginx/error.log` |
| Restart the API | `systemctl restart national-interior` |
| Did last night's backup run? | `systemctl list-timers national-interior-*` and `ls -lh /var/backups/national-interior` |
| Uploaded photo shows a broken image | `chmod -R a+rX /srv/national-interior/backend/media` |
| Certificate status | `certbot certificates` |
