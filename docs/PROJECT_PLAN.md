# National Interior — Project Analysis & Build Plan

## 1. What the inputs tell us

| Source | What we take from it |
|---|---|
| `docs/company details/National_Interior_Company_Details.pdf` | Identity (National Interior, owner Azar S, Podanur, Coimbatore, serves all of Tamil Nadu), **two business lines — UPVC works and Polywood works**, the services under each, material guidance (best for / limits), the 6-step work process, Instagram `@national_interior_`. Phone, WhatsApp, email, address, GSTIN, hours are *To be confirmed*, so they are **editable from the admin panel**, not hard-coded. |
| `docs/frontend design/frontend.html` | Visual language and interactions: DM Serif Display + Manrope, hero "film" with Ken-Burns shots and progress bars, split-word headline reveal, trust strip, services mosaic, material comparison tabs with meters, project filter grid, before/after drag slider, sticky process timeline with scroll progress, review carousel, Instagram reel grid, CTA block, kitchen layout + finish explorers, wardrobe hotspots, FAQ accordion, enquiry assistant, lightbox, page transition, reveal-on-scroll, circular mobile menu, WhatsApp float. The design only covers UPVC — we extend every part to Polywood too. |
| `docs/backend references/mitra-events-main.zip` | Architecture: Django `config/settings/{base,dev,prod}`, `apps/*` split (core, accounts, website, crm, analytics), email-login custom User with roles, JWT access token + **httpOnly refresh cookie**, `RoleAccess` permissions, public read-only API vs `cms/*` admin API, singleton `SiteSettings`, slugged published/ordered content, enquiry → Lead with honeypot + throttling, lead activity timeline + follow-ups, React admin under `/admin` with `shared/api/client.ts` axios refresh flow, React Query. Event-specific modules (bookings, accounting, vendors) are **not** relevant and are left out. |

## 2. Theme direction — light teak

Light, warm teak-wood palette (instead of the reference's grey-green):

| Token | Value | Use |
|---|---|---|
| `--bg` | `#F8F2EA` | page background (light teak cream) |
| `--sand` | `#EFE4D6` | alternate section background |
| `--teak` | `#A8734A` | primary accent, buttons, links |
| `--teak-d` | `#7E5232` | hover / emphasis |
| `--teak-l` | `#D8B48C` | highlights on dark |
| `--sage` | `#5F7461` | secondary accent (eyebrows, meters) |
| `--ink` | `#2C241E` | text |
| `--dark` | `#2B221B` | dark sections, footer (warm walnut) |

## 3. Stack & folders

```
C:\National interiors
├── backend\    Django 5.2 + DRF + SimpleJWT + PostgreSQL (psycopg 3)
├── frontend\   React 19 + Vite + React Router + React Query + Motion
├── database\   SQL to create the DB/user, pgAdmin guide, backup/restore scripts
└── docs\       references + this plan
```

## 4. Backend design (Django apps)

| App | Models | API |
|---|---|---|
| `core` | `TimeStampedModel`, `PublishableModel`, `SlugModel`, image-size validator, Indian phone normaliser, `RoleAccess` permission, pagination | — |
| `accounts` | `User` (email login, `OWNER / MANAGER / STAFF` roles) | `auth/login`, `auth/refresh` (cookie), `auth/logout`, `auth/me`, `auth/change-password`, `users` (owner only) |
| `website` | `SiteSettings` (singleton: contacts, hero text, stats, socials, map), `Service` (business line UPVC / Polywood, highlights, options, specs, cover + gallery), `ServiceImage`, `Project` (portfolio: category, line, location, brief, before/after), `ProjectImage`, `Testimonial`, `Faq`, `BlogPost` (Journal), `InstagramReel`, `MaterialComparison` rows | Public read-only: `website/settings, services, projects, testimonials, faqs, posts, reels, materials, home` (one call for homepage), `website/enquiry` (POST, throttled, honeypot). Admin: `cms/*` CRUD + reorder + image upload |
| `crm` | `Lead` (name, phone, location, service, business line, property type, budget, timeline, message, source, status pipeline NEW → CONTACTED → SITE_VISIT → QUOTATION_SENT → NEGOTIATION → WON / LOST, assigned_to), `LeadActivity` (timeline), `FollowUp` | `crm/leads` (filter/search, status change, notes, assign), `crm/follow-ups` |
| `analytics` | — | `analytics/dashboard`: lead counts by status, source, service, last 12 months, follow-ups due, content counts |

Seed command `seed_national` loads the company's real services, process, materials, FAQs and sample projects so the site is complete on day one.

## 5. Frontend design

**Public site** (`/`): Home, About, Services, service detail (`/services/:slug` — kitchen layout + finish explorers, wardrobe hotspots, window specs), Projects + project detail (lightbox, before/after), Why UPVC & Polywood (comparison tabs), Process, Journal + post, Contact (enquiry form → saves Lead in DB, then offers WhatsApp hand-off). All content comes from the API; the design's SVG artwork is the fallback until real photos are uploaded.

**Admin panel** (`/admin`): Login, Dashboard (KPIs + charts), Enquiries (list, filters, detail with status, notes timeline, follow-ups), Follow-ups, Website → Settings / Services / Projects / Testimonials / FAQs / Journal / Instagram reels / Materials, Users (owner), Profile & password.

## 6. Build order

1. Database: create `national_interior` DB.
2. Backend: settings, apps, migrations, seed, API tests.
3. Frontend public site with full animation set.
4. Admin panel wired to `cms/*` and `crm/*`.
5. End-to-end check: enquiry from site appears in admin; CMS edit appears on site.

## 7. Needed from Azar S (shown as editable placeholders until supplied)

Phone, WhatsApp, email, full address + PIN, working hours, Google Maps link, GSTIN, year established, UPVC/Polywood brands, thickness, warranty, real project photos and customer reviews.
