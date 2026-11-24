"""Billing rules. Views call these so numbering, totals, payments and the lead timeline stay consistent."""

from datetime import timedelta
from decimal import Decimal

from django.core.exceptions import ValidationError
from django.db import transaction
from django.db.models import Sum
from django.utils import timezone

from apps.crm import services as crm
from apps.crm.models import Lead, LeadActivity
from apps.quotations.calc import ExtraDiscountError, compute, inr
from apps.quotations.models import Quotation, QuotationProfile
from apps.quotations.services import next_number

from .models import Invoice, InvoiceItem, Receipt

ZERO = Decimal("0.00")
ITEM_FIELDS = ("room", "description", "specification", "hsn_sac", "quantity", "unit", "rate", "discount", "tax_rate")
HEADER_FIELDS = (
    "customer_name", "customer_phone", "customer_email", "customer_gstin", "site_address",
    "title", "business_line", "property_type", "tax_mode", "extra_discount", "notes",
)


# --- invoices --------------------------------------------------------------------


def invoice_defaults(lead=None, quotation=None):
    """A ready-to-edit draft: from a quotation (items and all), else from a lead, else blank."""
    profile = QuotationProfile.load()
    today = timezone.localdate()
    data = {
        "date": today,
        "due_date": today + timedelta(days=profile.invoice_due_days),
        "tax_mode": Quotation.TaxMode.INTRA,
        "extra_discount": "0.00",
        "terms": profile.invoice_terms,
        "notes": "",
        "items": [],
        "rooms": [""],
        "lead": None,
        "quotation": None,
        **{k: "" for k in HEADER_FIELDS if k not in ("tax_mode", "extra_discount", "notes")},
    }
    if quotation:
        data.update({k: getattr(quotation, k) for k in HEADER_FIELDS})
        data["extra_discount"] = str(quotation.extra_discount)
        data["notes"] = ""
        data["quotation"] = quotation.pk
        data["lead"] = quotation.lead_id
        data["items"] = [{k: getattr(i, k) for k in ITEM_FIELDS} for i in quotation.items.all()]
    elif lead:
        data.update(
            lead=lead.pk,
            customer_name=lead.name,
            customer_phone=lead.phone,
            customer_email=lead.email,
            site_address=lead.location,
            title=lead.service_label or "Home interiors",
            business_line=lead.business_line if lead.business_line in ("UPVC", "POLYWOOD", "BOTH") else "",
            property_type=lead.get_property_type_display() if lead.property_type else "",
        )
    return data


def _save_items(invoice, items):
    if not items:
        raise ValidationError({"items": "Add at least one item."})
    invoice.items.all().delete()
    objs = [InvoiceItem(invoice=invoice, order=i, **{k: it[k] for k in ITEM_FIELDS if k in it}) for i, it in enumerate(items)]
    try:
        totals = compute(objs, tax_mode=invoice.tax_mode, extra_discount=invoice.extra_discount)
    except ExtraDiscountError as exc:
        raise ValidationError({"extra_discount": str(exc)})
    except ValueError as exc:
        raise ValidationError({"items": str(exc)})
    for obj, amount in zip(objs, totals.line_amounts):
        obj.amount = amount
    InvoiceItem.objects.bulk_create(objs)
    for name in ("subtotal", "discount_total", "taxable_total", "cgst_total", "sgst_total", "igst_total", "round_off", "total"):
        setattr(invoice, name, getattr(totals, name))
    invoice.save()


@transaction.atomic
def create_invoice(*, items, user=None, **data):
    invoice = Invoice(**data, created_by=user)
    invoice.save()
    _save_items(invoice, items)
    return invoice


@transaction.atomic
def update_invoice(invoice, *, items=None, user=None, **data):
    if invoice.status != Invoice.Status.DRAFT:
        raise ValidationError({"status": "Issued invoices are locked. Cancel it and issue a corrected copy instead."})
    for k, v in data.items():
        setattr(invoice, k, v)
    _save_items(invoice, items if items is not None else [{k: getattr(i, k) for k in ITEM_FIELDS} for i in invoice.items.all()])
    return invoice


@transaction.atomic
def issue(invoice, *, user=None):
    """Gives the draft its invoice number. The customer becomes a client (lead → Won)."""
    invoice = Invoice.objects.select_for_update().get(pk=invoice.pk)
    if invoice.status != Invoice.Status.DRAFT:
        raise ValidationError({"status": "Only a draft can be issued."})
    if not invoice.items.exists():
        raise ValidationError({"items": "Add at least one item."})
    profile = QuotationProfile.load()
    invoice.number = next_number(profile.invoice_prefix, invoice.date)
    invoice.status = Invoice.Status.ISSUED
    invoice.issued_at = timezone.now()
    invoice.save(update_fields=["number", "status", "issued_at", "updated_at"])
    # Advances already received from this customer (no invoice yet) are applied to the new invoice.
    if invoice.lead_id:
        for r in Receipt.objects.filter(lead_id=invoice.lead_id, invoice__isnull=True).order_by("date", "id"):
            left = invoice.total - _paid(invoice)
            if left <= 0 or r.amount > left:
                break
            r.invoice = invoice
            r.save(update_fields=["invoice", "updated_at"])
        refresh_paid(invoice)
        lead = invoice.lead
        if lead.status != Lead.Status.WON:
            crm.change_status(lead, Lead.Status.WON, user=user, note=f"Invoice {invoice.number} issued — {inr(invoice.total)}")
        else:
            crm.record(lead, LeadActivity.Kind.NOTE, f"Invoice {invoice.number} issued — {inr(invoice.total)}", user)
    return invoice


@transaction.atomic
def cancel(invoice, reason, *, user=None):
    if invoice.status != Invoice.Status.ISSUED:
        raise ValidationError({"status": "Only an issued invoice can be cancelled."})
    if not (reason or "").strip():
        raise ValidationError({"reason": "Say why the invoice is being cancelled."})
    if invoice.receipts.exists():
        raise ValidationError({"status": "Payments are recorded against this invoice. Move or delete those receipts first."})
    invoice.status = Invoice.Status.CANCELLED
    invoice.cancelled_at = timezone.now()
    invoice.cancel_reason = reason.strip()[:200]
    invoice.save(update_fields=["status", "cancelled_at", "cancel_reason", "updated_at"])
    if invoice.lead_id:
        crm.record(invoice.lead, LeadActivity.Kind.NOTE, f"Invoice {invoice.number} cancelled — {invoice.cancel_reason}", user)
    return invoice


@transaction.atomic
def duplicate(invoice, *, user=None):
    """A new draft with the same customer and items (to correct a cancelled invoice, or bill again)."""
    data = {k: getattr(invoice, k) for k in HEADER_FIELDS}
    profile = QuotationProfile.load()
    today = timezone.localdate()
    return create_invoice(
        items=[{k: getattr(i, k) for k in ITEM_FIELDS} for i in invoice.items.all()],
        user=user, lead=invoice.lead, quotation=invoice.quotation, date=today,
        due_date=today + timedelta(days=profile.invoice_due_days), terms=invoice.terms, **data,
    )


# --- receipts --------------------------------------------------------------------


def _paid(invoice):
    return invoice.receipts.aggregate(s=Sum("amount"))["s"] or ZERO


def refresh_paid(invoice):
    if invoice is None:
        return
    invoice.amount_paid = _paid(invoice)
    invoice.save(update_fields=["amount_paid", "updated_at"])


def _check_receipt(invoice, amount, exclude=None):
    if invoice is None:
        return
    if invoice.status != Invoice.Status.ISSUED:
        raise ValidationError({"invoice": "Payments can only be recorded against an issued invoice."})
    already = invoice.receipts.exclude(pk=getattr(exclude, "pk", None)).aggregate(s=Sum("amount"))["s"] or ZERO
    left = invoice.total - already
    if amount > left:
        raise ValidationError({"amount": f"That's more than the {inr(left)} still due on {invoice.number}."})


@transaction.atomic
def create_receipt(*, user=None, **data):
    invoice = data.get("invoice")
    if invoice is not None:
        invoice = Invoice.objects.select_for_update().get(pk=invoice.pk)
        data["invoice"] = invoice
        data.setdefault("lead", invoice.lead)
        if not data.get("lead"):
            data["lead"] = invoice.lead
        data["customer_name"] = data.get("customer_name") or invoice.customer_name
    if not data.get("customer_name") and data.get("lead"):
        data["customer_name"] = data["lead"].name
    if not data.get("customer_name"):
        raise ValidationError({"customer_name": "Who paid? Pick a client or enter a name."})
    _check_receipt(invoice, data["amount"])
    profile = QuotationProfile.load()
    receipt = Receipt(**data, created_by=user)
    receipt.number = next_number(profile.receipt_prefix, receipt.date)
    receipt.save()
    refresh_paid(invoice)
    if receipt.lead_id:
        against = f" against {invoice.number}" if invoice else " (advance)"
        crm.record(receipt.lead, LeadActivity.Kind.NOTE, f"Payment received {inr(receipt.amount)} by {receipt.get_mode_display()}{against} — receipt {receipt.number}", user)
    return receipt


@transaction.atomic
def update_receipt(receipt, *, user=None, **data):
    old_invoice = receipt.invoice
    for k, v in data.items():
        setattr(receipt, k, v)
    if receipt.invoice is not None:
        receipt.invoice = Invoice.objects.select_for_update().get(pk=receipt.invoice.pk)
        receipt.lead = receipt.lead or receipt.invoice.lead
    _check_receipt(receipt.invoice, receipt.amount, exclude=receipt)
    receipt.save()
    refresh_paid(receipt.invoice)
    if old_invoice and old_invoice != receipt.invoice:
        refresh_paid(old_invoice)
    return receipt


@transaction.atomic
def delete_receipt(receipt):
    invoice = receipt.invoice
    receipt.delete()
    refresh_paid(invoice)
