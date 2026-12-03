"""Imports deploy/content/ni_content.json into the website. Run it through deploy/import_content.sh, which takes a
backup, adds the photos, does a practice run (DRY_RUN=1) and asks before the real run.

Replaces the website content with the contents of ni_content.json. Untouched: logins, leads, follow-ups,
tasks, quotations, invoices, receipts, expenses and the Instagram connection. The live address fields are kept.
Everything happens in one transaction: if any step fails, nothing changes.
"""

import json
import os
from pathlib import Path

from django.conf import settings
from django.core import serializers
from django.core.management.color import no_style
from django.db import connection, transaction
from django.db.migrations.recorder import MigrationRecorder

from apps.crm.models import Lead
from apps.website.models import (
    Faq, HeroSlide, InstagramReel, LegalPage, MaterialProfile, ProcessStep, Project, ProjectImage, Service,
    ServiceImage, SiteSettings, Testimonial,
)

SRC = Path(os.environ.get("NI_CONTENT", "/srv/national-interior/deploy/content/ni_content.json"))
DRY = os.environ.get("DRY_RUN") == "1"
# Company & contact fields the live site keeps (the address was updated there).
KEEP = ["address", "area", "hero_location", "service_area", "map_link", "map_embed_url"]
# Deleted children-first, then replaced from the export.
REPLACE = [ProjectImage, Project, ServiceImage, Service, HeroSlide, Testimonial, Faq, ProcessStep, MaterialProfile,
           InstagramReel, LegalPage]
NEEDED_MIGRATION = ("website", "0011_process_image")


class DryRun(Exception):
    pass


def main():
    # 1. The server must run the same code as the computer the content came from.
    if not MigrationRecorder.Migration.objects.filter(app=NEEDED_MIGRATION[0], name=NEEDED_MIGRATION[1]).exists():
        raise SystemExit(f"STOP: database change {NEEDED_MIGRATION[1]} is not applied here. Run deploy/deploy.sh first. Nothing changed.")
    payload = json.loads(SRC.read_text())

    # 2. Every photo the content uses must already be on this server.
    media = Path(settings.MEDIA_ROOT)
    missing = [n for n in payload["files"] if not (media / n).is_file()]
    if missing:
        raise SystemExit(f"STOP: {len(missing)} photos are not in {media} yet (extract ni_media.tar.gz first). Nothing changed.\n  e.g. {missing[:3]}")

    objects = list(serializers.deserialize("json", json.dumps(payload["objects"])))
    print(f"{'DRY RUN — ' if DRY else ''}importing {len(objects)} rows, {len(payload['files'])} photos")

    with transaction.atomic():
        live = SiteSettings.load()
        kept = {f: getattr(live, f) for f in KEEP}
        # Leads that point at a service: re-link them afterwards by the service's slug when it still exists.
        lead_links = {lead.pk: lead.service.slug for lead in Lead.objects.select_related("service").exclude(service=None)}

        for model in REPLACE:
            n = model.objects.count()
            model.objects.all().delete()
            print(f"  removed {n:3} {model.__name__}")

        added = {}
        for obj in objects:
            obj.save()
            added[type(obj.object).__name__] = added.get(type(obj.object).__name__, 0) + 1
        for name, n in sorted(added.items()):
            print(f"  added   {n:3} {name}")

        s = SiteSettings.load()
        for f, v in kept.items():
            setattr(s, f, v)
        s.save()
        print(f"  kept live address: {s.address or s.area!r}")

        by_slug = {sv.slug: sv for sv in Service.objects.all()}
        relinked = 0
        for lead_id, slug in lead_links.items():
            if slug in by_slug:
                Lead.objects.filter(pk=lead_id).update(service=by_slug[slug])
                relinked += 1
        if lead_links:
            print(f"  leads linked to a service: {len(lead_links)} (re-linked {relinked}; the rest keep the service name as text)")

        # IDs were loaded as-is; move the counters past them so items added later in the admin don't clash.
        with connection.cursor() as cur:
            for sql in connection.ops.sequence_reset_sql(no_style(), REPLACE + [SiteSettings]):
                cur.execute(sql)

        if DRY:
            raise DryRun

    print("Done. Open the website to check.")


try:
    main()
except DryRun:
    print("Dry run finished — everything above was undone. Run again without DRY_RUN=1 to apply.")
