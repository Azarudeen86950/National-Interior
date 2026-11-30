"""Polywood -> Plywood: the business now works in UPVC and Plywood only.

- Category codes POLYWOOD -> PLYWOOD on services, projects, FAQs, enquiries, quotations and invoices.
- Website content (settings, hero, services, projects, captions, FAQs, process, legal pages, default
  quotation terms) is reworded. Claims that were true of Polywood, a PVC board ("PVC-based", "lightweight",
  foil finishes, water/termite-proof), are rewritten for plywood (BWP grade, termite-treated, sealed edges).
- The Plywood comparison card becomes one of "our" materials; the Polywood card is deleted.
- Testimonials that quote a customer about Polywood are unpublished (customers' words are not rewritten).
- Enquiry messages, activity notes, and the text of quotations/invoices already issued are left as they were.
"""

from django.db import migrations

# Sentence-level rewrites: claims that were true of Polywood (a PVC board) but not of plywood.
# Applied BEFORE the plain Polywood -> Plywood word swap. Shared by the data migration and the seed edit.
REWRITES = [
    ("Thoughtfully designed UPVC and Polywood kitchens, wardrobes and home interiors — water-resistant, termite-resistant and made to measure for your home.",
     "Thoughtfully designed UPVC and Plywood kitchens, wardrobes and home interiors — made to measure, with the right material for every room."),
    ("That is why we work in UPVC and Polywood. Both are water- and termite-resistant, low-maintenance and made to measure. UPVC is our choice for kitchens, wet areas, windows and doors; Polywood — a lightweight PVC-based board — is ideal for kitchens, wardrobes, bathroom and utility storage and TV units.",
     "That is why we work in UPVC and Plywood, made to measure for every room. UPVC is our choice for kitchens, wet areas, windows and doors — it doesn't absorb water and termites can't feed on it. Plywood — water-resistant BWP grades, termite-treated, with every edge sealed — is ideal for wardrobes, TV units, pooja units and dry-area kitchen cabinets."),
    ("Polywood cabinets with laminate and foil finishes — lightweight, water- and termite-resistant.",
     "Plywood cabinets in water-resistant BWP grades with sealed edges, finished in laminate or veneer."),
    ("Polywood is a PVC-based board that resists water and termites while staying lightweight. Finished in laminates or foils, it gives a warm, furniture-like kitchen that is easy to live with.",
     "Built from water-resistant BWP-grade plywood, termite-treated and edge-sealed, and finished in laminates or veneers — a warm, sturdy, furniture-like kitchen that is easy to live with."),
    ("Material: Polywood (PVC-based board)", "Material: Plywood (BWP grade, termite-treated)"),
    ("Finishes: Laminate / foil", "Finishes: Laminate / veneer"),
    ("Sliding and hinged wardrobes, lofts and dressing units in water- and termite-resistant Polywood.",
     "Sliding and hinged wardrobes, lofts and dressing units in sturdy, termite-treated Plywood."),
    ("Wet areas are where ordinary boards fail first. Our Polywood vanity and utility units are made for splashes and humidity.",
     "Wet areas are where ordinary boards fail first. We build vanity and utility units in BWP-grade Plywood with every edge sealed, and recommend UPVC where they'll be splashed every day."),
    ("Lightweight Polywood sliding wardrobes", "Plywood sliding wardrobes"),
    ("Termite-resistant Polywood", "Termite-treated Plywood"),
    ("Water-resistant Polywood vanities", "BWP-grade Plywood vanities with sealed edges"),
    ("What is Polywood?", "What kind of plywood do you use?"),
    ("Polywood is a PVC-based board. It is water- and termite-resistant and lightweight, and is finished with laminates or foils — ideal for kitchens, wardrobes, bathroom and utility storage and TV units.",
     "Water-resistant BWP-grade plywood, treated against termites, with every exposed edge sealed. It is finished with laminates or veneers — ideal for wardrobes, TV units, pooja units and kitchen cabinets away from constant water."),
    ("Polywood suits kitchens, wardrobes, bathroom and utility storage and TV units.",
     "Plywood suits wardrobes, TV units, pooja units and dry-area storage, with the widest choice of finishes."),
    ("UPVC and Polywood should be kept away from direct high heat, and heavy loads need proper support.",
     "UPVC and Plywood should be kept away from direct high heat, Plywood away from standing water, and heavy loads need proper support."),
    ("Avoid direct high heat on UPVC and Polywood surfaces; heavy loads need proper support.",
     "Avoid direct high heat on UPVC and Plywood surfaces, and standing water on Plywood; heavy loads need proper support."),
    # Quotation item suggestions (apps/quotations/library.py)
    ("Polywood, water-resistant, with basin cut-out", "BWP-grade Plywood, sealed edges, with basin cut-out"),
]


# Highlights of the former Polywood services only (Service highlights lists); never applied to UPVC text.
FORMER_POLYWOOD_HIGHLIGHTS = {
    "PVC-based board — water- and termite-resistant": "BWP-grade, termite-treated plywood",
    "Lightweight cabinets": "Every edge sealed",
    "Laminate and foil finishes": "Laminate and veneer finishes",
    "Water- and termite-resistant": "Termite-treated, edge-sealed plywood",
    "Lightweight shutters": "Sturdy shutters that hold hinges well",
}

# The Plywood comparison card becomes "ours" (it was the competitor card). Same structure as MaterialProfile.
PLYWOOD_MATERIAL = {
    "name": "Plywood",
    "is_ours": True,
    "tagline": "Best for wardrobes, TV units, pooja units and dry-area kitchen cabinets.",
    "rows": [
        {"label": "Moisture", "score": 3, "text": "Water-resistant in BWP grades with every edge sealed; not for areas that stay wet."},
        {"label": "Termites", "score": 4, "text": "Termite-treated grades resist termites."},
        {"label": "Maintenance", "score": 3, "text": "Laminates hold well; edges need attention."},
        {"label": "Finishes", "score": 5, "text": "Very wide range, including veneers."},
        {"label": "Limits", "score": 3, "text": "Can swell if water reaches unsealed edges."},
        {"label": "Best suited for", "score": 0, "text": "Wardrobes, TV units, pooja units and dry-area kitchen cabinets."},
    ],
    "advantages": ["Widest choice of finishes, incl. veneers", "Strong — holds screws and heavy loads", "Termite-treated grades", "Easy to repair and refinish"],
    "limitations": ["Keep away from standing water", "Every edge must be sealed"],
}


def _rw(text):
    for old, new in REWRITES:
        text = text.replace(old, new)
    return text.replace("Polywood", "Plywood").replace("polywood", "plywood").replace("POLYWOOD", "PLYWOOD")


def _rw_value(value):
    if isinstance(value, str):
        return _rw(value)
    if isinstance(value, list):
        return [_rw_value(v) for v in value]
    if isinstance(value, dict):
        return {k: _rw_value(v) for k, v in value.items()}
    return value


CONTENT = {
    "SiteSettings": ["tagline", "hero_subtitle", "about_body", "about_story", "seo_description", "seo_title"],
    "HeroSlide": ["caption", "title", "subtitle"],
    "Service": ["title", "slug", "short_description", "description", "highlights", "options", "features", "specs", "seo_title", "seo_description"],
    "ServiceImage": ["caption"],
    "Project": ["title", "slug", "summary", "brief", "solution", "highlights", "seo_title", "seo_description"],
    "ProjectImage": ["caption"],
    "Faq": ["question", "answer"],
    "ProcessStep": ["title", "description", "tip"],
    "LegalPage": ["intro", "body"],
}


def forwards(apps, schema_editor):
    for app, model in [("website", "Service"), ("website", "Project"), ("crm", "Lead"), ("quotations", "Quotation"), ("billing", "Invoice")]:
        apps.get_model(app, model).objects.filter(business_line="POLYWOOD").update(business_line="PLYWOOD")
    Faq = apps.get_model("website", "Faq")
    Faq.objects.filter(topic="POLYWOOD").update(topic="PLYWOOD")

    # Highlights of former-Polywood services first (these phrases would be wrong for plywood, never for UPVC).
    for service in apps.get_model("website", "Service").objects.filter(business_line="PLYWOOD"):
        service.highlights = [FORMER_POLYWOOD_HIGHLIGHTS.get(h, h) for h in (service.highlights or [])]
        service.save(update_fields=["highlights"])

    for name, fields in CONTENT.items():
        Model = apps.get_model("website", name)
        fields = [f for f in fields if any(f == x.name for x in Model._meta.concrete_fields)]
        for obj in Model.objects.all():
            changed = [f for f in fields if _rw_value(getattr(obj, f)) != getattr(obj, f)]
            for f in changed:
                setattr(obj, f, _rw_value(getattr(obj, f)))
            if changed:
                obj.save(update_fields=changed)

    Profile = apps.get_model("quotations", "QuotationProfile")
    for p in Profile.objects.all():
        p.default_terms = _rw(p.default_terms)
        p.save(update_fields=["default_terms"])

    Testimonial = apps.get_model("website", "Testimonial")
    for t in Testimonial.objects.filter(quote__icontains="polywood"):
        t.is_published = False
        t.service_label = _rw(t.service_label)
        t.save(update_fields=["is_published", "service_label"])
    for t in Testimonial.objects.filter(service_label__icontains="polywood"):
        t.service_label = _rw(t.service_label)
        t.save(update_fields=["service_label"])

    Material = apps.get_model("website", "MaterialProfile")
    poly = Material.objects.filter(name__iexact="polywood").first()
    ply = Material.objects.filter(name__iexact="plywood").first()
    if ply is None and poly is not None:
        ply, poly = poly, None
    if ply is not None:
        for key, value in PLYWOOD_MATERIAL.items():
            setattr(ply, key, value)
        if poly is not None:
            ply.order = poly.order
        ply.save()
    if poly is not None:
        poly.delete()


def backwards(apps, schema_editor):
    # Restores the category codes so earlier code keeps working; reworded text is not reverted.
    for app, model in [("website", "Service"), ("website", "Project"), ("crm", "Lead"), ("quotations", "Quotation"), ("billing", "Invoice")]:
        apps.get_model(app, model).objects.filter(business_line="PLYWOOD").update(business_line="POLYWOOD")
    apps.get_model("website", "Faq").objects.filter(topic="PLYWOOD").update(topic="POLYWOOD")


class Migration(migrations.Migration):
    dependencies = [
        ("website", "0006_plywood_choices"),
        ("crm", "0004_plywood_choices"),
        ("quotations", "0004_plywood_choices"),
        ("billing", "0002_plywood_choices"),
    ]

    operations = [migrations.RunPython(forwards, backwards)]
