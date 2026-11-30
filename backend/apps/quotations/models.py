"""Quotations for National Interior: built on an enquiry, priced room by room, downloadable as a PDF."""

from decimal import Decimal

from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models

from apps.core.models import BusinessLine, TimeStampedModel

ZERO = Decimal("0.00")


def money(**kwargs):
    return models.DecimalField(max_digits=14, decimal_places=2, default=ZERO, **kwargs)


DEFAULT_TERMS = """Prices are based on the site measurements taken; final quantities are confirmed before production.
Any change in design, size or material after approval will be quoted separately.
Civil, electrical, plumbing and painting work are not included unless listed above.
Site must be ready and accessible for installation on the agreed date.
Material colours may vary slightly from shade cards and samples.
Avoid direct high heat on UPVC and Plywood surfaces, and standing water on Plywood; heavy loads need proper support."""

DEFAULT_INVOICE_TERMS = """Payment is due by the due date shown above.
Please quote the invoice number when paying by bank transfer or UPI.
Goods once installed are covered by the warranty stated in the quotation.
Subject to Coimbatore jurisdiction."""

DEFAULT_PAYMENT_SCHEDULE = [
    {"label": "Advance on order confirmation", "percent": 50},
    {"label": "Before installation (material ready)", "percent": 40},
    {"label": "On completion and handover", "percent": 10},
]


class QuotationProfile(TimeStampedModel):
    """Single row (pk=1): what every quotation needs. Address, phone and email come from Website → Company & contact."""

    legal_name = models.CharField(max_length=160, default="National Interior")
    gstin = models.CharField("GSTIN", max_length=15, blank=True)
    state = models.CharField(max_length=40, default="Tamil Nadu", help_text="Your state, for CGST + SGST vs IGST")
    signatory = models.CharField(max_length=120, default="Azar S")

    number_prefix = models.CharField(max_length=8, default="NI-QT")
    valid_days = models.PositiveSmallIntegerField(default=15)
    default_delivery = models.CharField(max_length=240, default="Installation within 25–30 working days from advance and final design approval.")
    default_warranty = models.CharField(
        max_length=240, default="Warranty on material and workmanship as per manufacturer terms; hardware as per brand warranty."
    )
    default_exclusions = models.TextField(default="Civil, electrical, plumbing and painting work\nGranite / quartz counter top unless listed\nAppliances (hob, chimney, sink, taps)")
    default_terms = models.TextField(default=DEFAULT_TERMS)
    default_payment_schedule = models.JSONField(default=list, blank=True)

    # Invoices & receipts (Accounts & billing → Settings)
    invoice_prefix = models.CharField(max_length=8, default="NI-INV")
    receipt_prefix = models.CharField(max_length=8, default="NI-RC")
    invoice_due_days = models.PositiveSmallIntegerField(default=7)
    invoice_terms = models.TextField(default=DEFAULT_INVOICE_TERMS)
    bank_account_name = models.CharField(max_length=120, blank=True)
    bank_name = models.CharField(max_length=120, blank=True)
    bank_account_number = models.CharField(max_length=30, blank=True)
    bank_ifsc = models.CharField("IFSC", max_length=11, blank=True)
    bank_branch = models.CharField(max_length=120, blank=True)
    upi_id = models.CharField("UPI ID", max_length=60, blank=True)

    def save(self, *args, **kwargs):
        self.pk = 1
        if not self.default_payment_schedule:
            self.default_payment_schedule = DEFAULT_PAYMENT_SCHEDULE
        super().save(*args, **kwargs)

    @classmethod
    def load(cls):
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj

    def __str__(self):
        return "Accounts settings"


class QuotationSequence(models.Model):
    """Running number per prefix per financial year (Apr–Mar)."""

    prefix = models.CharField(max_length=8)
    financial_year = models.CharField(max_length=7)  # "2026-27"
    last_number = models.PositiveIntegerField(default=0)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["prefix", "financial_year"], name="uniq_quote_seq")]


class Quotation(TimeStampedModel):
    class Status(models.TextChoices):
        DRAFT = "DRAFT", "Draft"
        SENT = "SENT", "Sent to customer"
        ACCEPTED = "ACCEPTED", "Accepted"
        REJECTED = "REJECTED", "Rejected"

    class TaxMode(models.TextChoices):
        INTRA = "INTRA", "Within Tamil Nadu (CGST + SGST)"
        INTER = "INTER", "Other state (IGST)"
        NONE = "NONE", "No GST"

    number = models.CharField(max_length=30, unique=True, editable=False)
    lead = models.ForeignKey("crm.Lead", null=True, blank=True, on_delete=models.SET_NULL, related_name="quotations")
    revision_of = models.ForeignKey("self", null=True, blank=True, on_delete=models.SET_NULL, related_name="revisions")
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.DRAFT, db_index=True)
    date = models.DateField()
    valid_until = models.DateField(null=True, blank=True)

    # Customer (copied from the enquiry, editable)
    customer_name = models.CharField(max_length=160)
    customer_phone = models.CharField(max_length=20, blank=True)
    customer_email = models.EmailField(blank=True)
    customer_gstin = models.CharField("Customer GSTIN", max_length=15, blank=True)
    site_address = models.TextField(blank=True)

    # Project
    title = models.CharField(max_length=200, help_text='e.g. "UPVC modular kitchen & wardrobes — 3BHK"')
    business_line = models.CharField(max_length=10, choices=BusinessLine.choices, blank=True)
    property_type = models.CharField(max_length=60, blank=True)

    tax_mode = models.CharField(max_length=5, choices=TaxMode.choices, default=TaxMode.INTRA)
    extra_discount = money(validators=[MinValueValidator(0)], help_text="Overall discount on the taxable total")

    payment_schedule = models.JSONField(default=list, blank=True)  # [{"label", "percent"}]
    delivery = models.CharField(max_length=240, blank=True)
    warranty = models.CharField(max_length=240, blank=True)
    exclusions = models.TextField(blank=True)
    terms = models.TextField(blank=True)
    notes = models.TextField(blank=True, help_text="Shown on the quotation, above the terms")

    # Totals, recalculated on every save
    subtotal = money()
    discount_total = money()
    taxable_total = money()
    cgst_total = money()
    sgst_total = money()
    igst_total = money()
    round_off = money()
    total = money()

    sent_at = models.DateTimeField(null=True, blank=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")

    class Meta:
        ordering = ["-date", "-id"]

    def __str__(self):
        return f"{self.number} — {self.customer_name}"


class QuotationItem(models.Model):
    class Unit(models.TextChoices):
        SQFT = "sq.ft", "sq.ft"
        RFT = "rft", "running ft"
        NOS = "nos", "nos"
        SET = "set", "set"
        LOT = "lot", "lot"
        SQM = "sq.m", "sq.m"

    quotation = models.ForeignKey(Quotation, on_delete=models.CASCADE, related_name="items")
    room = models.CharField(max_length=80, blank=True, help_text='Area, e.g. "Kitchen", "Master bedroom"')
    description = models.CharField(max_length=300)
    specification = models.CharField(max_length=300, blank=True, help_text="Material, finish, hardware")
    hsn_sac = models.CharField("HSN/SAC", max_length=10, blank=True)
    quantity = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("1"), validators=[MinValueValidator(Decimal("0.01"))])
    unit = models.CharField(max_length=8, choices=Unit.choices, default=Unit.NOS)
    rate = models.DecimalField(max_digits=12, decimal_places=2, validators=[MinValueValidator(0)])
    discount = money(validators=[MinValueValidator(0)])
    tax_rate = models.DecimalField(max_digits=5, decimal_places=2, default=Decimal("18"), validators=[MinValueValidator(0), MaxValueValidator(28)])
    amount = money()  # taxable value of the line (qty × rate − discount)
    order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["order", "id"]

    def __str__(self):
        return self.description
