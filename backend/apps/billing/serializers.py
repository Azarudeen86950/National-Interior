import re
from decimal import Decimal

from rest_framework import serializers

from apps.core.fields import NameField, drf
from apps.core.images import is_heif_name, web_image
from apps.core.validators import validate_any_phone, validate_gstin
from apps.crm.models import Lead
from apps.quotations.models import Quotation

from .models import Expense, Invoice, InvoiceItem, Receipt

MAX_BILL_MB = 8


class InvoiceItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = InvoiceItem
        fields = ["id", "room", "description", "specification", "hsn_sac", "quantity", "unit", "rate", "discount", "tax_rate", "amount"]
        read_only_fields = ["id", "amount"]


class _InvoiceMixin(serializers.Serializer):
    status_label = serializers.CharField(source="get_status_display", read_only=True)
    payment_status = serializers.CharField(read_only=True)
    payment_label = serializers.SerializerMethodField()
    balance = serializers.DecimalField(max_digits=14, decimal_places=2, read_only=True)

    def get_payment_label(self, obj):
        return Invoice.Payment(obj.payment_status).label


class InvoiceListSerializer(_InvoiceMixin, serializers.ModelSerializer):
    lead_name = serializers.CharField(source="lead.name", read_only=True, default=None)

    class Meta:
        model = Invoice
        fields = [
            "id", "number", "lead", "lead_name", "status", "status_label", "payment_status", "payment_label", "date", "due_date",
            "customer_name", "customer_phone", "title", "total", "amount_paid", "balance", "created_at",
        ]


class InvoiceReceiptSerializer(serializers.ModelSerializer):
    mode_label = serializers.CharField(source="get_mode_display", read_only=True)

    class Meta:
        model = Receipt
        fields = ["id", "number", "date", "amount", "mode", "mode_label", "reference"]


class InvoiceSerializer(_InvoiceMixin, serializers.ModelSerializer):
    customer_name = NameField(max_length=160)
    items = InvoiceItemSerializer(many=True)
    lead = serializers.PrimaryKeyRelatedField(queryset=Lead.objects.all(), allow_null=True, required=False)
    quotation = serializers.PrimaryKeyRelatedField(queryset=Quotation.objects.all(), allow_null=True, required=False)
    quotation_number = serializers.CharField(source="quotation.number", read_only=True, default=None)
    lead_name = serializers.CharField(source="lead.name", read_only=True, default=None)
    lead_phone = serializers.CharField(source="lead.phone", read_only=True, default=None)
    receipts = InvoiceReceiptSerializer(many=True, read_only=True)
    created_by_name = serializers.CharField(source="created_by.full_name", read_only=True, default=None)

    class Meta:
        model = Invoice
        fields = [
            "id", "number", "lead", "lead_name", "lead_phone", "quotation", "quotation_number", "status", "status_label", "payment_status", "payment_label",
            "date", "due_date", "customer_name", "customer_phone", "customer_email", "customer_gstin", "site_address",
            "title", "business_line", "property_type", "tax_mode", "extra_discount", "notes", "terms",
            "subtotal", "discount_total", "taxable_total", "cgst_total", "sgst_total", "igst_total", "round_off", "total",
            "amount_paid", "balance", "items", "receipts", "issued_at", "cancelled_at", "cancel_reason", "created_by_name", "created_at", "updated_at",
        ]
        read_only_fields = [
            "number", "status", "subtotal", "discount_total", "taxable_total", "cgst_total", "sgst_total", "igst_total", "round_off", "total",
            "amount_paid", "issued_at", "cancelled_at", "cancel_reason", "created_at", "updated_at",
        ]
        extra_kwargs = {"title": {"max_length": 200}, "notes": {"max_length": 2000}, "terms": {"max_length": 6000}, "site_address": {"max_length": 500}}

    validate_customer_gstin = staticmethod(drf(validate_gstin))
    validate_customer_phone = staticmethod(drf(validate_any_phone))

    def validate_items(self, items):
        if not items:
            raise serializers.ValidationError("Add at least one item.")
        for i, it in enumerate(items, 1):
            if it.get("discount", 0) > it.get("quantity", 0) * it.get("rate", 0):
                raise serializers.ValidationError(f"Item {i}: discount can't be more than quantity × rate.")
        return items

    def validate(self, attrs):
        day = attrs.get("date", getattr(self.instance, "date", None))
        due = attrs.get("due_date", getattr(self.instance, "due_date", None))
        if day and due and due < day:
            raise serializers.ValidationError({"due_date": "The due date can't be before the invoice date."})
        quotation = attrs.get("quotation")
        if quotation and attrs.get("lead") is None and "lead" not in attrs:
            attrs["lead"] = quotation.lead
        return attrs


class ReceiptSerializer(serializers.ModelSerializer):
    mode_label = serializers.CharField(source="get_mode_display", read_only=True)
    invoice_number = serializers.CharField(source="invoice.number", read_only=True, default=None)
    lead_name = serializers.CharField(source="lead.name", read_only=True, default=None)
    lead_phone = serializers.CharField(source="lead.phone", read_only=True, default=None)
    lead = serializers.PrimaryKeyRelatedField(queryset=Lead.objects.all(), allow_null=True, required=False)
    invoice = serializers.PrimaryKeyRelatedField(queryset=Invoice.objects.filter(status=Invoice.Status.ISSUED), allow_null=True, required=False)
    customer_name = NameField(max_length=160, required=False, allow_blank=True)

    class Meta:
        model = Receipt
        fields = [
            "id", "number", "date", "lead", "lead_name", "lead_phone", "invoice", "invoice_number", "customer_name", "amount", "mode", "mode_label",
            "reference", "notes", "created_at",
        ]
        read_only_fields = ["number", "created_at"]
        extra_kwargs = {"amount": {"min_value": Decimal("0.01"), "max_value": Decimal("999999999999")}}

    def validate_reference(self, value):
        value = value.strip()
        if value and not re.fullmatch(r"[\w\-/ .#]{1,80}", value):
            raise serializers.ValidationError("Use letters, numbers, spaces and - / . # only.")
        return value

    def validate(self, attrs):
        invoice = attrs.get("invoice", getattr(self.instance, "invoice", None))
        lead = attrs.get("lead", getattr(self.instance, "lead", None))
        if invoice and lead and invoice.lead_id and invoice.lead_id != lead.pk:
            raise serializers.ValidationError({"invoice": "This invoice belongs to a different client."})
        if not invoice and not lead and not (attrs.get("customer_name") or getattr(self.instance, "customer_name", "")):
            raise serializers.ValidationError({"customer_name": "Pick a client or an invoice, or enter who paid."})
        return attrs


class BillField(serializers.FileField):
    """An uploaded bill; an empty string removes it. Returned as a site-relative /media/ URL."""

    def validate_empty_values(self, data):
        if data == "":
            return (True, None)
        return super().validate_empty_values(data)

    def to_internal_value(self, data):
        f = super().to_internal_value(data)
        # A bill photographed on an iPhone arrives as HEIC; store it as a JPEG anyone can open.
        return web_image(f) if is_heif_name(getattr(f, "name", "")) else f

    def to_representation(self, value):
        return value.url if value else None


class ExpenseSerializer(serializers.ModelSerializer):
    bill = BillField(required=False, allow_null=True)
    category_label = serializers.CharField(source="get_category_display", read_only=True)
    mode_label = serializers.CharField(source="get_mode_display", read_only=True)
    lead = serializers.PrimaryKeyRelatedField(queryset=Lead.objects.all(), allow_null=True, required=False)
    lead_name = serializers.CharField(source="lead.name", read_only=True, default=None)

    class Meta:
        model = Expense
        fields = [
            "id", "date", "category", "category_label", "vendor", "vendor_gstin", "description", "amount", "gst_amount", "total",
            "mode", "mode_label", "reference", "lead", "lead_name", "bill", "notes", "created_at",
        ]
        read_only_fields = ["total", "created_at"]
        extra_kwargs = {"amount": {"min_value": Decimal("0.01"), "max_value": Decimal("999999999999")}, "gst_amount": {"min_value": Decimal("0"), "max_value": Decimal("999999999999")}}

    validate_vendor_gstin = staticmethod(drf(validate_gstin))

    def validate_bill(self, f):
        if f and f.size > MAX_BILL_MB * 1024 * 1024:
            raise serializers.ValidationError(f"Bills must be under {MAX_BILL_MB} MB.")
        return f

    def validate(self, attrs):
        amount = attrs.get("amount", getattr(self.instance, "amount", 0)) or 0
        gst = attrs.get("gst_amount", getattr(self.instance, "gst_amount", 0)) or 0
        if gst > amount * 28 / 100 + 1:
            raise serializers.ValidationError({"gst_amount": "GST can't be more than 28% of the amount."})
        return attrs


class ClientSerializer(serializers.ModelSerializer):
    status_label = serializers.CharField(source="get_status_display", read_only=True)
    invoice_count = serializers.IntegerField(read_only=True)
    billed = serializers.SerializerMethodField()
    paid = serializers.SerializerMethodField()
    due = serializers.SerializerMethodField()

    class Meta:
        model = Lead
        fields = ["id", "name", "phone", "email", "location", "service_label", "status", "status_label", "invoice_count", "billed", "paid", "due", "created_at"]

    def _t(self, obj, k):
        return self.context.get("totals", {}).get(obj.pk, {}).get(k, 0)

    def get_billed(self, obj):
        return self._t(obj, "billed")

    def get_paid(self, obj):
        return self._t(obj, "paid")

    def get_due(self, obj):
        return self._t(obj, "due")
