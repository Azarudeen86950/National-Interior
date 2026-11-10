"""Load and delete showcase ('dummy') data.

Every row the loader creates is listed in DemoObject; every field it changes on a real row is
listed in DemoChange with the original value. `clear_demo()` uses those two lists to remove the
demo rows (and their uploaded files) and put the real rows back exactly as they were.
"""

import json
import random
from datetime import timedelta
from decimal import Decimal

from django.contrib.contenttypes.models import ContentType
from django.core.serializers.json import DjangoJSONEncoder
from django.db import models, transaction
from django.utils import timezone

from apps.accounts.models import Role, User
from apps.crm.models import FollowUp, Lead, LeadActivity
from apps.website.models import (
    BlogPost,
    HeroSlide,
    InstagramReel,
    Project,
    ProjectImage,
    Service,
    ServiceImage,
    SiteSettings,
    Testimonial,
)

from . import content as C
from .images import FOR_ART, FOR_CATEGORY, avatar, photo
from .models import DemoChange, DemoObject

DEMO_PASSWORD = "Demo@12345"


class DemoAlreadyLoaded(Exception):
    pass


def is_loaded():
    return DemoObject.objects.exists() or DemoChange.objects.exists()


def status():
    by_model = {}
    for row in DemoObject.objects.select_related("content_type"):
        name = row.content_type.model_class()._meta.verbose_name_plural.title()
        by_model[name] = by_model.get(name, 0) + 1
    return {
        "loaded": is_loaded(),
        "created": by_model,
        "created_total": sum(by_model.values()),
        "changed_fields": DemoChange.objects.count(),
        "demo_password": DEMO_PASSWORD if is_loaded() else None,
    }


# --- tracking helpers ---------------------------------------------------------


def _ct(obj):
    return ContentType.objects.get_for_model(obj, for_concrete_model=True)


def created(obj):
    DemoObject.objects.create(content_type=_ct(obj), object_id=obj.pk)
    return obj


def _jsonable(value):
    return json.loads(json.dumps(value, cls=DjangoJSONEncoder))


def change(obj, **values):
    """Sets fields on a real row, remembering the original value of each the first time it is changed."""
    ct = _ct(obj)
    for name, new in values.items():
        field = obj._meta.get_field(name)
        if not DemoChange.objects.filter(content_type=ct, object_id=obj.pk, field=name).exists():
            if isinstance(field, models.FileField):
                old = getattr(obj, name).name or ""
            else:
                old = field.value_from_object(obj)
            DemoChange.objects.create(content_type=ct, object_id=obj.pk, field=name, old_value=_jsonable(old))
        if isinstance(field, models.FileField):
            getattr(obj, name).save(new.name, new, save=False)
        else:
            setattr(obj, name, new)
    obj.save()
    return obj


def _file_fields(model):
    return [f for f in model._meta.get_fields() if isinstance(f, models.FileField)]


# --- clearing -------------------------------------------------------------------


@transaction.atomic
def clear_demo():
    """Deletes every demo row and file, and restores changed fields. Returns counts."""
    deleted = 0
    # Quotations someone made on a demo enquiry go with it (otherwise they'd be left without an enquiry).
    from apps.quotations.models import Quotation

    demo_leads = DemoObject.objects.filter(content_type=ContentType.objects.get_for_model(Lead)).values("object_id")
    deleted += Quotation.objects.filter(lead__in=demo_leads).exclude(
        pk__in=DemoObject.objects.filter(content_type=ContentType.objects.get_for_model(Quotation)).values("object_id")
    ).delete()[1].get("quotations.Quotation", 0)
    for row in DemoObject.objects.select_related("content_type").order_by("-id"):
        model = row.content_type.model_class()
        obj = model.objects.filter(pk=row.object_id).first()
        if obj is not None:
            for f in _file_fields(model):
                file = getattr(obj, f.name)
                if file:
                    file.delete(save=False)
            obj.delete()
            deleted += 1
    restored = 0
    for ch in DemoChange.objects.select_related("content_type").order_by("-id"):
        model = ch.content_type.model_class()
        obj = model.objects.filter(pk=ch.object_id).first()
        if obj is None:
            continue
        field = obj._meta.get_field(ch.field)
        if isinstance(field, models.FileField):
            current = getattr(obj, ch.field)
            if current and current.name != (ch.old_value or ""):
                current.delete(save=False)
            setattr(obj, ch.field, ch.old_value or "")
        else:
            setattr(obj, ch.field, field.to_python(ch.old_value) if ch.old_value is not None else None)
        obj.save(update_fields=[ch.field])
        restored += 1
    DemoObject.objects.all().delete()
    DemoChange.objects.all().delete()
    return {"deleted": deleted, "restored": restored}


# --- loading ---------------------------------------------------------------------


@transaction.atomic
def load_demo(log=lambda msg: None):
    if is_loaded():
        raise DemoAlreadyLoaded("Demo data is already loaded. Delete it first.")
    rnd = random.Random(2026)
    seed = iter(range(10_000, 99_999))

    def img(scene, name, **kw):
        return photo(scene, name, next(seed), **kw)

    # 1. Company details & homepage photos
    log("Company details and homepage photos")
    site = SiteSettings.load()
    change(
        site,
        **C.SETTINGS,
        owner_photo=img("living", "owner", size=(900, 900)),
        about_image=img("kitchen", "about", layout="L"),
        about_image_2=img("material", "about-2"),
        before_image=img("before", "home-before"),
        after_image=img("kitchen", "home-after", palette="teak", layout="L"),
        cta_image=img("kitchen", "cta", palette="charcoal"),
    )

    # 2. Hero film photos
    log("Hero film photos")
    for slide in HeroSlide.objects.all():
        change(slide, image=img(FOR_ART.get(slide.art, "kitchen"), f"hero-{slide.pk}", size=(1920, 1200)))

    # 3. Services: cover + gallery photos
    log("Service photos")
    for s in Service.objects.all():
        scene = FOR_CATEGORY.get(s.category, "living")
        change(s, cover_image=img(scene, f"service-{s.slug}"))
        for k in range(3):
            created(ServiceImage.objects.create(service=s, image=img(scene, f"service-{s.slug}-{k}"), caption=f"{s.title} — finish option {k + 1}", order=k))

    # 4. Existing projects: photos; plus new demo projects
    log("Project photos and demo projects")
    for p in Project.objects.all():
        scene = FOR_CATEGORY.get(p.category, "living")
        change(p, cover_image=img(scene, f"project-{p.slug}"), after_image=img(scene, f"project-{p.slug}-after"), before_image=img("before", f"project-{p.slug}-before"))
        for k in range(2):
            created(ProjectImage.objects.create(project=p, image=img(scene, f"project-{p.slug}-{k}"), caption=f"{p.title} — view {k + 2}", order=k))
    services = {s.slug: s for s in Service.objects.all()}
    for i, d in enumerate(C.PROJECTS):
        scene = FOR_CATEGORY[d["category"]]
        p = created(
            Project.objects.create(
                **{k: v for k, v in d.items() if k not in ("service", "palette")},
                service=services.get(d["service"]),
                completed_on=timezone.localdate() - timedelta(days=20 + i * 37),
                art={"KITCHEN": "kitchen", "WARDROBE": "wardrobe", "WINDOWS": "windowArt"}.get(d["category"], "home"),
                order=i,
                cover_image=img(scene, f"demo-project-{i}", palette=d.get("palette")),
                after_image=img(scene, f"demo-project-{i}-after", palette=d.get("palette")),
                before_image=img("before", f"demo-project-{i}-before"),
            )
        )
        for k in range(3):
            created(ProjectImage.objects.create(project=p, image=img(scene, f"demo-project-{i}-{k}"), caption=f"{p.title} — view {k + 2}", order=k))

    # 5. Reviews
    log("Customer reviews")
    for i, r in enumerate(C.REVIEWS):
        created(Testimonial.objects.create(**r, photo=avatar(r["client_name"], 500 + i), order=i, is_featured=True))

    # 6. Journal: covers + extra posts
    log("Journal covers and articles")
    for post in BlogPost.objects.all():
        change(post, cover_image=img(FOR_ART.get(post.art, "living"), f"post-{post.slug}"))
    for i, post in enumerate(C.POSTS):
        created(
            BlogPost.objects.create(
                **{k: v for k, v in post.items() if k != "scene"},
                published_on=timezone.localdate() - timedelta(days=3 + i * 9),
                cover_image=img(post["scene"], f"demo-post-{i}"),
            )
        )

    # 7. Instagram reels
    log("Instagram reel covers")
    for reel in InstagramReel.objects.all():
        change(reel, thumbnail=img(FOR_ART.get(reel.art, "kitchen"), f"reel-{reel.pk}", size=(720, 1120)))

    # 8. Team
    log("Demo team members")
    team = []
    for t in C.TEAM:
        u = User.objects.create_user(password=DEMO_PASSWORD, **t)
        team.append(created(u))
    owner = User.objects.filter(role=Role.OWNER).exclude(pk__in=[u.pk for u in team]).first()
    people = [u for u in [owner, *team] if u]

    # 9. Enquiries with timelines and follow-ups
    log("Enquiries, timelines and follow-ups")
    _make_leads(rnd, people, list(services.values()))

    # 10. Quotations for enquiries that have reached the quotation stage
    log("Quotations")
    _make_quotations(rnd, people)
    return status()


def _make_quotations(rnd, people):
    from apps.quotations import library
    from apps.quotations import services as qs
    from apps.quotations.models import Quotation, QuotationSequence

    # Remember the number counters so deleting the demo puts real numbering back where it was.
    existing = {seq.pk for seq in QuotationSequence.objects.all()}
    for seq in QuotationSequence.objects.all():
        change(seq, last_number=seq.last_number)

    stage_status = {
        Lead.Status.QUOTATION_SENT: Quotation.Status.SENT,
        Lead.Status.NEGOTIATION: Quotation.Status.SENT,
        Lead.Status.WON: Quotation.Status.ACCEPTED,
        Lead.Status.LOST: Quotation.Status.REJECTED,
    }
    leads = Lead.objects.filter(pk__in=DemoObject.objects.filter(content_type=_ct(Lead())).values("object_id"), status__in=list(stage_status))
    for lead in leads.select_related("service"):
        rooms = library.ROOMS_FOR_CATEGORY.get(lead.service.category if lead.service else "KITCHEN", ["Kitchen"])
        items = []
        for room in rooms:
            for desc, spec, unit, rate in rnd.sample(library.items_for_room(room), k=min(3, len(library.items_for_room(room)))):
                qty = {"rft": rnd.randint(8, 16), "sq.ft": rnd.randint(30, 90), "nos": rnd.randint(1, 2), "set": 1}.get(unit, 1)
                items.append({"room": room, "description": desc, "specification": spec, "unit": unit, "quantity": qty, "rate": rate, "discount": 0, "tax_rate": 18})
        draft = qs.defaults_for(lead)
        draft.pop("items")
        draft.pop("rooms")
        draft["lead"] = lead
        draft["date"] = (lead.quotation_sent_at or timezone.now()).date()
        draft["valid_until"] = draft["date"] + timedelta(days=15)
        draft["extra_discount"] = Decimal(rnd.choice([0, 0, 2000, 5000]))
        quote = created(qs.create_quotation(items=items, user=rnd.choice(people), **draft))
        target = stage_status[lead.status]
        Quotation.objects.filter(pk=quote.pk).update(status=target, sent_at=lead.quotation_sent_at)
        Lead.objects.filter(pk=lead.pk).update(quoted_amount=quote.total, quotation_details=f"Quotation {quote.number} — {', '.join(rooms)}")
    for seq in QuotationSequence.objects.exclude(pk__in=existing):
        created(seq)


def _make_leads(rnd, people, services):
    now = timezone.now()
    statuses = (
        [Lead.Status.NEW] * 7 + [Lead.Status.CONTACTED] * 7 + [Lead.Status.SITE_VISIT] * 6
        + [Lead.Status.QUOTATION_SENT] * 6 + [Lead.Status.NEGOTIATION] * 4 + [Lead.Status.WON] * 9 + [Lead.Status.LOST] * 5
    )
    sources = [s for s, w in C.SOURCE_WEIGHTS for _ in range(w)]
    flow = [Lead.Status.NEW, Lead.Status.CONTACTED, Lead.Status.SITE_VISIT, Lead.Status.QUOTATION_SENT, Lead.Status.NEGOTIATION, Lead.Status.WON]
    labels = dict(Lead.Status.choices)

    for i, status in enumerate(statuses):
        first, last = rnd.choice(C.FIRST_NAMES), rnd.choice(C.LAST_NAMES)
        svc = rnd.choice(services)
        # New enquiries are recent; closed ones spread across the last 11 months.
        age_days = rnd.randint(0, 6) if status == Lead.Status.NEW else rnd.randint(4, 330)
        created_at = now - timedelta(days=age_days, hours=rnd.randint(0, 10), minutes=rnd.randint(0, 59))
        source = rnd.choice(sources)
        quoted = status in (Lead.Status.QUOTATION_SENT, Lead.Status.NEGOTIATION, Lead.Status.WON, Lead.Status.LOST)
        lead = Lead.objects.create(
            name=f"{first} {last}",
            phone=f"+9190000{10000 + i:05d}"[:13],
            email=f"{first.lower()}.{last.lower()}{i}@example.com" if rnd.random() < 0.5 else "",
            location=rnd.choice(C.LOCATIONS),
            service=svc,
            service_label=svc.title,
            business_line=svc.business_line,
            property_type=rnd.choice([c for c, _ in Lead.PropertyType.choices][:4]),
            budget=rnd.choice(C.BUDGETS),
            timeline=rnd.choice(C.TIMELINES),
            message=rnd.choice(C.MESSAGES).format(service=svc.title.lower()),
            source=source,
            source_page=rnd.choice(["/contact", f"/services/{svc.slug}", "/services", "/"]) if source in ("WEBSITE", "ASSISTANT") else "",
            status=status,
            lost_reason=rnd.choice(C.LOST_REASONS) if status == Lead.Status.LOST else "",
            quoted_amount=Decimal(rnd.randrange(80, 900) * 1000) if quoted else None,
            quotation_details=rnd.choice(C.QUOTATION_DETAILS).format(service=svc.title) if quoted else "",
            quotation_sent_at=created_at + timedelta(days=rnd.randint(3, 9)) if quoted else None,
            assigned_to=rnd.choice(people) if status != Lead.Status.NEW or rnd.random() < 0.3 else None,
        )
        Lead.objects.filter(pk=lead.pk).update(created_at=created_at, updated_at=created_at)
        created(lead)

        # Timeline that walks through each stage up to the current status.
        t = created_at
        acts = [(LeadActivity.Kind.CREATED, f"Enquiry received via {lead.get_source_display()}", None)]
        stop = flow.index(status) if status in flow else rnd.randint(1, 3)
        for k in range(1, stop + 1):
            note_kind, note = rnd.choice(C.STAGE_NOTES[flow[k]])
            acts.append((note_kind, note, rnd.choice(people)))
            acts.append((LeadActivity.Kind.STATUS, f"{labels[flow[k - 1]]} → {labels[flow[k]]}", rnd.choice(people)))
        if status == Lead.Status.LOST:
            acts.append((LeadActivity.Kind.STATUS, f"{labels[flow[stop]]} → Lost. Reason: {lead.lost_reason}", rnd.choice(people)))
        if lead.assigned_to:
            acts.insert(1, (LeadActivity.Kind.ASSIGNED, f"Assigned to {lead.assigned_to.full_name}", rnd.choice(people)))
        span = max(1, (now - created_at).total_seconds())
        for k, (kind, text, user) in enumerate(acts):
            t = created_at + timedelta(seconds=span * (k / (len(acts) + 1)) * 0.8)
            LeadActivity.objects.create(lead=lead, kind=kind, text=text, created_by=user, created_at=t)
        Lead.objects.filter(pk=lead.pk).update(status_changed_at=t)

        # Follow-ups: open leads get pending ones (some overdue, some today, some upcoming); others get done ones.
        if lead.is_open:
            when = rnd.choice(["overdue", "today", "upcoming", "upcoming"])
            local = timezone.localtime(now).replace(minute=0, second=0, microsecond=0)
            due = {
                "overdue": local - timedelta(days=rnd.randint(1, 4), hours=-rnd.randint(0, 5)),
                "today": local.replace(hour=rnd.choice([10, 12, 15, 17])),
                "upcoming": local + timedelta(days=rnd.randint(1, 9)),
            }[when].replace(hour=rnd.choice([10, 11, 12, 15, 16, 17]))
            kind, note = rnd.choice(C.FOLLOW_UPS[status])
            created(FollowUp.objects.create(lead=lead, due_at=due, kind=kind, notes=note, assigned_to=lead.assigned_to or rnd.choice(people)))
            LeadActivity.objects.create(
                lead=lead, kind=LeadActivity.Kind.FOLLOW_UP, created_by=rnd.choice(people), created_at=t,
                text=f"{dict(FollowUp.Kind.choices)[kind]} scheduled for {timezone.localtime(due):%d %b, %I:%M %p}",
            )
        if status not in (Lead.Status.NEW,):
            done_at = created_at + timedelta(days=1, hours=2)
            if done_at < now:
                f = FollowUp.objects.create(
                    lead=lead, due_at=done_at, kind=FollowUp.Kind.CALL, notes="First call back",
                    assigned_to=lead.assigned_to, completed_at=done_at, completed_by=lead.assigned_to or people[0],
                    outcome=rnd.choice(C.CALL_OUTCOMES),
                )
                created(f)
