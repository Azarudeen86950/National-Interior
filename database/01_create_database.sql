-- National Interior — database bootstrap
-- Run as the postgres superuser (pgAdmin Query Tool on the "postgres" DB, or psql).
-- Django creates all tables itself via `python manage.py migrate`.

CREATE DATABASE national_interior
    WITH OWNER = postgres
         ENCODING = 'UTF8'
         TEMPLATE = template0
         LC_COLLATE = 'C'
         LC_CTYPE = 'C';

COMMENT ON DATABASE national_interior IS 'National Interior — company website, CMS and enquiry CRM';
