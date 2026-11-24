"""Quotation rules. Views go through these so totals, numbering and the enquiry timeline stay consistent."""

from datetime import timedelta

from django.core.exceptions import ValidationError
from django.db import transaction
from django.utils import timezone

from apps.crm import services as crm
from apps.crm.models import Lead, LeadActivity
from apps.website.models import SiteSettings

from . import library
from .calc import ExtraDiscountError, compute, inr
from .models import Quotation, QuotationItem, QuotationProfile, QuotationSequence

ITEM_FIELDS = ("room", "description", "specification", "hsn_sac", "quantity", "unit", "rate", "discount", "tax_rate")


def financial_year(day):
    start = day.year if day.month >= 4 else day.year - 1
    return f"{start}-{str(start + 1)[-2:]}"


def next_number(prefix, day):
    fy = financial_year(day)
    seq, _ = QuotationSequence.objects.select_for_update().get_or_create(prefix=prefix, financial_year=fy)
    seq.last_number += 1
    seq.save(update_fields=["last_number"])
    return f"{prefix}/{fy}/{seq.last_number:03d}"


def defaults_for(lead: Lead | None):
    """A ready-to-edit draft: customer from the enquiry, terms and schedule from Quotation settings."""
    profile = QuotationProfile.load()
    today = timezone.localdate()
    data = {
        "date": today,
        "valid_until": today + timedelta(days=profile.valid_days),
        "tax_mode": Quotation.TaxMode.INTRA,
        "extra_discount": "0.00",
        "payment_schedule": profile.default_payment_schedule,
        "delivery": profile.default_delivery,
        "warranty": profile.default_warranty,
        "exclusions": profile.default_exclusions,
        "terms": profile.default_terms,
        "notes": "",
        "items": [],
        "customer_name": "",
        "customer_phone": "",
        "customer_email": "",
        "customer_gstin": "",
        "site_address": "",
        "title": "",
        "business_line": "",
        "property_type": "",
        "rooms": ["Kitchen"],
    }
    if lead:
        data.update(
            lead=lead.pk,
            customer_name=lead.name,
            customer_phone=lead.phone,
            customer_email=lead.email,
            site_address=lead.location,
            title=lead.service_label or "Home interiors",
            business_line=lead.business_line if lead.business_line in ("UPVC", "POLYWOOD", "BOTH") else "",
            property_type=lead.get_property_type_display() if lead.property_type else "",
            rooms=library.ROOMS_FOR_CATEGORY.get(lead.service.category if lead.service else "", ["Kitchen"]),
        )
    return data


def _save_items(quotation, items):
    quotation.items.all().delete()
    objs = []
    for i, it in enumerate(items):
        objs.append(QuotationItem(quotation=quotation, order=i, **{k: it[k] for k in ITEM_FIELDS if k in it}))
    try:
        totals = compute(objs, tax_mode=quotation.tax_mode, extra_discount=quotation.extra_discount)
    except ExtraDiscountError as exc:
        raise ValidationError({"extra_discount": str(exc)})
    except ValueError as exc:
        raise ValidationError({"items": str(exc)})
    for obj, amount in zip(objs, totals.line_amounts):
        obj.amount = amount
    QuotationItem.objects.bulk_create(objs)
    for name in ("subtotal", "discount_total", "taxable_total", "cgst_total", "sgst_total", "igst_total", "round_off", "total"):
        setattr(quotation, name, getattr(totals, name))
    quotation.save()


@transaction.atomic
def create_quotation(*, items, user=None, **data):
    if not items:
        raise ValidationError({"items": "Add at least one item."})
    profile = QuotationProfile.load()
    quotation = Quotation(**data, created_by=user)
    quotation.number = next_number(profile.number_prefix, quotation.date)
    quotation.save()
    _save_items(quotation, items)
    if quotation.lead_id:
        crm.record(quotation.lead, LeadActivity.Kind.NOTE, f"Quotation {quotation.number} prepared — {inr(quotation.total)}", user)
    return quotation


@transaction.atomic
def update_quotation(quotation, *, items=None, user=None, **data):
    for k, v in data.items():
        setattr(quotation, k, v)
    if items is not None:
        if not items:
            raise ValidationError({"items": "Add at least one item."})
        _save_items(quotation, items)
    else:
        _save_items(quotation, [{k: getattr(i, k) for k in ITEM_FIELDS} for i in quotation.items.all()])
    _sync_lead_amount(quotation, user)
    return quotation


def _sync_lead_amount(quotation, user):
    """A correction to the quotation the customer currently holds must move the enquiry's quoted amount too."""
    live = (Quotation.Status.SENT, Quotation.Status.ACCEPTED)
    lead = quotation.lead
    if not lead or quotation.status not in live or lead.quoted_amount == quotation.total:
        return
    latest = lead.quotations.filter(status__in=live).order_by("-sent_at", "-id").first()
    if latest is None or latest.pk != quotation.pk:
        return  # an older offer was corrected; the enquiry follows the newest one
    lead.quoted_amount = quotation.total
    lead.quotation_details = _summary(quotation)
    lead.save(update_fields=["quoted_amount", "quotation_details", "updated_at"])
    crm.record(lead, LeadActivity.Kind.NOTE, f"Quotation {quotation.number} corrected — now {inr(quotation.total)}", user)


@transaction.atomic
def duplicate(quotation, *, user=None):
    """New revision with a fresh number, as a draft."""
    items = [{k: getattr(i, k) for k in ITEM_FIELDS} for i in quotation.items.all()]
    fields = {
        f.name: getattr(quotation, f.name)
        for f in Quotation._meta.concrete_fields
        if f.name not in ("id", "number", "status", "sent_at", "created_at", "updated_at", "created_by", "revision_of", "lead", "date", "valid_until")
        and not f.name.endswith("_total")
        and f.name not in ("subtotal", "round_off", "total")
    }
    today = timezone.localdate()
    profile = QuotationProfile.load()
    return create_quotation(
        items=items, user=user, lead=quotation.lead, revision_of=quotation, date=today, valid_until=today + timedelta(days=profile.valid_days), **fields
    )


def _summary(quotation):
    rooms = []
    for item in quotation.items.all():
        if item.room and item.room not in rooms:
            rooms.append(item.room)
    return f"Quotation {quotation.number}" + (f" — {', '.join(rooms)}" if rooms else f" — {quotation.title}")


@transaction.atomic
def mark(quotation, status, *, user=None):
    """Sent → enquiry moves to Quotation sent with this amount. Accepted → enquiry Won."""
    if status not in Quotation.Status.values or status == Quotation.Status.DRAFT:
        raise ValidationError({"status": "Choose sent, accepted or rejected."})
    quotation.status = status
    if status == Quotation.Status.SENT and not quotation.sent_at:
        quotation.sent_at = timezone.now()
    quotation.save(update_fields=["status", "sent_at", "updated_at"])

    lead = quotation.lead
    if not lead:
        return quotation
    if status == Quotation.Status.SENT:
        lead.quoted_amount = quotation.total
        lead.quotation_details = _summary(quotation)
        lead.save(update_fields=["quoted_amount", "quotation_details", "updated_at"])
        if lead.status in (Lead.Status.NEW, Lead.Status.CONTACTED, Lead.Status.SITE_VISIT, Lead.Status.LOST):
            crm.change_status(lead, Lead.Status.QUOTATION_SENT, user=user, quoted_amount=quotation.total)
        else:
            crm.record(lead, LeadActivity.Kind.NOTE, f"Quotation {quotation.number} sent — {inr(quotation.total)}", user)
    elif status == Quotation.Status.ACCEPTED:
        lead.quoted_amount = quotation.total
        lead.save(update_fields=["quoted_amount", "updated_at"])
        if lead.status != Lead.Status.WON:
            crm.change_status(lead, Lead.Status.WON, user=user, note=f"Quotation {quotation.number} accepted — {inr(quotation.total)}")
    else:
        crm.record(lead, LeadActivity.Kind.NOTE, f"Quotation {quotation.number} rejected by customer", user)
    return quotation


def company_block():
    """Company details for the PDF. Contact details live in one place: Website → Company & contact."""
    p = QuotationProfile.load()
    s = SiteSettings.load()
    return {
        "name": p.legal_name or s.business_name,
        "tagline": s.tagline,
        "address": s.address or s.area,
        "phone": " / ".join(x for x in (s.phone, s.phone_2) if x),
        "email": s.email,
        "gstin": p.gstin or s.gstin,
        "instagram": s.instagram_handle,
        "state": p.state,
        "signatory": p.signatory,
    }
