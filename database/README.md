# Database — PostgreSQL

| Setting | Value |
|---|---|
| Server | PostgreSQL 17, `localhost:5432` |
| Database | `national_interior` |
| User / password | `postgres` / *your local password* (set it in `backend/.env`) |
| Django connection | `DATABASE_URL` in `backend/.env` |

## Files

| File | Purpose |
|---|---|
| `01_create_database.sql` | Creates the empty `national_interior` database. Run once. |
| `02_schema_snapshot.sql` | Reference snapshot of every table Django creates (read-only — regenerate with `pg_dump --schema-only` after model changes). Do **not** run it to build the schema; use migrations. |
| `backup.ps1` / `restore.ps1` | Full backup / restore in pg_dump custom format, into `database/backups/`. |

## First-time setup

1. **Create the database** — in pgAdmin: *Servers → PostgreSQL 17 → Databases → right-click → Create → Database…*, name `national_interior`, owner `postgres`. Or run `01_create_database.sql` in the Query Tool.
2. **Create the tables** — from `backend/`:
   ```
   .venv\Scripts\python manage.py migrate
   ```
3. **Load starting content + owner login**:
   ```
   .venv\Scripts\python manage.py seed_national
   ```

## Tables

| Group | Tables |
|---|---|
| Admin users | `accounts_user`, `token_blacklist_*` (logged-out refresh tokens) |
| Website content | `website_sitesettings` (1 row), `website_heroslide`, `website_service`, `website_serviceimage`, `website_project`, `website_projectimage`, `website_testimonial`, `website_faq`, `website_processstep`, `website_materialprofile`, `website_blogpost`, `website_instagramreel` |
| Enquiries (CRM) | `crm_lead`, `crm_leadactivity` (timeline), `crm_followup` |
| Django | `django_*`, `auth_*` |

Uploaded photos are stored on disk in `backend/media/`; the database keeps their paths. Back up both.

## Viewing data in pgAdmin

*national_interior → Schemas → public → Tables → right-click a table → View/Edit Data → All Rows.* Example queries:

```sql
-- Latest enquiries
SELECT id, name, phone, service_label, status, source, created_at
FROM crm_lead ORDER BY created_at DESC LIMIT 20;

-- Enquiries per status
SELECT status, count(*) FROM crm_lead GROUP BY status ORDER BY 2 DESC;
```

Edit content through the admin panel (`/admin`) rather than directly in tables, so validation and timelines stay correct.
