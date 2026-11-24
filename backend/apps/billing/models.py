"""Accounts & billing: GST invoices, payment receipts and business expenses.

Invoices share the quotation's line-item maths (apps.quotations.calc). An invoice is numbered only when it is
issued, so issued numbers run without gaps; issued invoices are locked and corrected by cancelling and re-issuing.
"""

from decimal import Decimal

from django.conf import settings
from django.core.validators import FileExtensionValidator, MaxValueValidator, MinValueValidator
from django.db import models
from django.utils import timezone

from apps.core.models import BusinessLine, TimeStampedModel
from apps.quotations.models import Quotation, QuotationItem

ZERO = Decimal("0.00")


def money(**kwargs):
    return models.DecimalField(max_digits=14, decimal_places=2, default=ZERO, **kwargs)


class PaymentMode(models.TextChoices):
    UPI = "UPI", "UPI"
    BANK = "BANK", "Bank transfer (NEFT/IMPS/RTGS)"
    CASH = "CASH", "Cash"
    CHEQUE = "CHEQUE", "Cheque"
    CARD = "CARD", "Card"
    OTHER = "OTHER", "Other"


class Invoice(TimeStampedModel):
    class Status(models.TextChoices):
        DRAFT = "DRAFT", "Draft"
        ISSUED = "ISSUED", "Issued"
        CANCELLED = "CANCELLED", "Cancelled"

    class Payment(models.TextChoices):
        """Derived from status, amount paid and due date — never stored."""

        DRAFT = "DRAFT", "Draft"
        UNPAID = "UNPAID", "Unpaid"
        PARTLY_PAID = "PARTLY_PAID", "Partly paid"
        PAID = "PAID", "Paid"
        OVERDUE = "OVERDUE", "Overdue"
        CANCELLED = "CANCELLED", "Cancelled"

    TaxMode = Quotation.TaxMode

    number = models.CharField(max_length=30, unique=True, null=True, blank=True, editable=False)
    lead = models.ForeignKey("crm.Lead", null=True, blank=True, on_delete=models.SET_NULL, related_name="invoices")
    quotation = models.ForeignKey(Quotation, null=True, blank=True, on_delete=models.SET_NULL, related_name="invoices")
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.DRAFT, db_index=True)
    date = models.DateField()
    due_date = models.DateField(null=True, blank=True)

    customer_name = models.CharField(max_length=160)
    customer_phone = models.CharField(max_length=20, blank=True)
    customer_email = models.EmailField(blank=True)
    customer_gstin = models.CharField("Customer GSTIN", max_length=15, blank=True)
    site_address = models.TextField("Billing / site address", blank=True)

    title = models.CharField(max_length=200)
    business_line = models.CharField(max_length=10, choices=BusinessLine.choices, blank=True)
    property_type = models.CharField(max_length=60, blank=True)

    tax_mode = models.CharField(max_length=5, choices=Quotation.TaxMode.choices, default=Quotation.TaxMode.INTRA)
    extra_discount = money(validators=[MinValueValidator(0)])
    notes = models.TextField(blank=True)
    terms = models.TextField(blank=True)

    subtotal = money()
    discount_total = money()
    taxable_total = money()
    cgst_total = money()
    sgst_total = money()
    igst_total = money()
    round_off = money()
    total = money()
    amount_paid = money()

    issued_at = models.DateTimeField(null=True, blank=True)
    cancelled_at = models.DateTimeField(null=True, blank=True)
    cancel_reason = models.CharField(max_length=200, blank=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")

    class Meta:
        ordering = ["-date", "-id"]
        indexes = [models.Index(fields=["status", "-date"])]

    def __str__(self):
        return f"{self.number or 'Draft invoice'} — {self.customer_name}"

    @property
    def balance(self):
        return ZERO if self.status != self.Status.ISSUED else max(self.total - self.amount_paid, ZERO)

    @property
    def payment_status(self):
        if self.status == self.Status.DRAFT:
            return self.Payment.DRAFT
        if self.status == self.Status.CANCELLED:
            return self.Payment.CANCELLED
        if self.amount_paid >= self.total:
            return self.Payment.PAID
        if self.due_date and self.due_date < timezone.localdate():
            return self.Payment.OVERDUE
        return self.Payment.PARTLY_PAID if self.amount_paid > 0 else self.Payment.UNPAID


class InvoiceItem(models.Model):
    Unit = QuotationItem.Unit

    invoice = models.ForeignKey(Invoice, on_delete=models.CASCADE, related_name="items")
    room = models.CharField(max_length=80, blank=True)
    description = models.CharField(max_length=300)
    specification = models.CharField(max_length=300, blank=True)
    hsn_sac = models.CharField("HSN/SAC", max_length=10, blank=True)
    quantity = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("1"), validators=[MinValueValidator(Decimal("0.01"))])
    unit = models.CharField(max_length=8, choices=QuotationItem.Unit.choices, default=QuotationItem.Unit.NOS)
    rate = models.DecimalField(max_digits=12, decimal_places=2, validators=[MinValueValidator(0)])
    discount = money(validators=[MinValueValidator(0)])
    tax_rate = models.DecimalField(max_digits=5, decimal_places=2, default=Decimal("18"), validators=[MinValueValidator(0), MaxValueValidator(28)])
    amount = money()
    order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["order", "id"]

    def __str__(self):
        return self.description


class Receipt(TimeStampedModel):
    """Money received from a customer — against an invoice, or as an advance before one is issued."""

    Mode = PaymentMode

    number = models.CharField(max_length=30, unique=True, editable=False)
    date = models.DateField(default=timezone.localdate)
    lead = models.ForeignKey("crm.Lead", null=True, blank=True, on_delete=models.SET_NULL, related_name="receipts")
    invoice = models.ForeignKey(Invoice, null=True, blank=True, on_delete=models.PROTECT, related_name="receipts")
    customer_name = models.CharField(max_length=160)
    amount = models.DecimalField(max_digits=14, decimal_places=2, validators=[MinValueValidator(Decimal("0.01"))])
    mode = models.CharField(max_length=8, choices=PaymentMode.choices, default=PaymentMode.UPI)
    reference = models.CharField(max_length=80, blank=True, help_text="UTR / transaction id / cheque number")
    notes = models.CharField(max_length=300, blank=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")

    class Meta:
        ordering = ["-date", "-id"]

    def __str__(self):
        return f"{self.number} — {self.customer_name}"


def _bill_path(instance, filename):
    return f"expenses/{timezone.localdate():%Y/%m}/{filename}"


class Expense(TimeStampedModel):
    class Category(models.TextChoices):
        MATERIAL = "MATERIAL", "Materials & boards"
        HARDWARE = "HARDWARE", "Hardware & fittings"
        LABOUR = "LABOUR", "Labour & carpentry"
        TRANSPORT = "TRANSPORT", "Transport & delivery"
        SALARY = "SALARY", "Salaries"
        RENT = "RENT", "Rent"
        UTILITIES = "UTILITIES", "Electricity, phone & internet"
        MARKETING = "MARKETING", "Marketing & ads"
        TOOLS = "TOOLS", "Tools & machinery"
        OFFICE = "OFFICE", "Office & admin"
        TAX = "TAX", "Taxes & fees"
        OTHER = "OTHER", "Other"

    Mode = PaymentMode

    date = models.DateField(default=timezone.localdate, db_index=True)
    category = models.CharField(max_length=10, choices=Category.choices, default=Category.MATERIAL)
    vendor = models.CharField(max_length=160, blank=True)
    description = models.CharField(max_length=300)
    amount = models.DecimalField("Amount before GST", max_digits=14, decimal_places=2, validators=[MinValueValidator(Decimal("0.01"))])
    gst_amount = money(validators=[MinValueValidator(0)], help_text="GST paid on this bill (input tax)")
    total = money()
    mode = models.CharField(max_length=8, choices=PaymentMode.choices, default=PaymentMode.UPI)
    reference = models.CharField(max_length=80, blank=True)
    vendor_gstin = models.CharField("Vendor GSTIN", max_length=15, blank=True)
    lead = models.ForeignKey("crm.Lead", null=True, blank=True, on_delete=models.SET_NULL, related_name="expenses", help_text="Project this was spent on")
    bill = models.FileField(
        upload_to=_bill_path, blank=True, validators=[FileExtensionValidator(["pdf", "jpg", "jpeg", "png", "webp"])]
    )
    notes = models.CharField(max_length=300, blank=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")

    class Meta:
        ordering = ["-date", "-id"]

    def save(self, *args, **kwargs):
        self.total = (self.amount or ZERO) + (self.gst_amount or ZERO)
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.date} · {self.description}"
