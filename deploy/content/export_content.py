"""Refreshes this content package from YOUR COMPUTER's website content (inside backend/):

    .venv/bin/python manage.py shell < ../deploy/content/export_content.py

Writes into deploy/content/:
  ni_content.json   the website content (services, projects, hero slides, FAQs, process steps, materials,
                    Instagram reels, legal pages, Company & contact settings) — no logins, leads or billing
  ni_media.tar.gz   only the photos that content uses
"""

import json
import tarfile
from pathlib import Path

from django.conf import settings
from django.core import serializers

from apps.website.models import (
    Faq, HeroSlide, InstagramReel, LegalPage, MaterialProfile, ProcessStep, Project, ProjectImage, Service,
    ServiceImage, SiteSettings, Testimonial,
)

OUT = Path(settings.BASE_DIR).parent / "deploy" / "content"
MODELS = [SiteSettings, Service, ServiceImage, Project, ProjectImage, HeroSlide, Testimonial, Faq, ProcessStep,
          MaterialProfile, InstagramReel, LegalPage]

objects, files = [], set()
for model in MODELS:
    rows = list(model.objects.all())
    objects += rows
    for row in rows:
        for f in model._meta.fields:
            if f.get_internal_type() in ("ImageField", "FileField"):
                name = getattr(row, f.name).name
                if name:
                    files.add(name)
    print(f"{model.__name__:16} {len(rows):3} rows")

data = json.loads(serializers.serialize("json", objects))
(OUT / "ni_content.json").write_text(json.dumps({"files": sorted(files), "objects": data}, indent=1, ensure_ascii=False))

media = Path(settings.MEDIA_ROOT)
missing = [n for n in files if not (media / n).is_file()]
if missing:
    raise SystemExit(f"These photos are referenced but missing on this computer: {missing}")
with tarfile.open(OUT / "ni_media.tar.gz", "w:gz") as tar:
    for name in sorted(files):
        tar.add(media / name, arcname=f"media/{name}")

print(f"\n{len(files)} photos -> {OUT / 'ni_media.tar.gz'}")
print(f"content  -> {OUT / 'ni_content.json'}")
