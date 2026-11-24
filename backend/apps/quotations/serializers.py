import re

from rest_framework import serializers

from apps.core.fields import NameField, drf
from apps.core.validators import validate_any_phone, validate_gstin

from apps.crm.models import Lead

from .models import Quotation, QuotationItem, QuotationProfile


class QuotationItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = QuotationItem
        fields = ["id", "room", "description", "specification", "hsn_sac", "quantity", "unit", "rate", "discount", "tax_rate", "amount"]
        read_only_fields = ["id", "amount"]


class ScheduleField(serializers.JSONField):
    def to_internal_value(self, data):
        data = super().to_internal_value(data) or []
        if not isinstance(data, list):
            raise serializers.ValidationError("Must be a list.")
        clean = []
        for row in data:
            if not isinstance(row, dict) or not str(row.get("label", "")).strip():
                continue
            try:
                pct = float(row.get("percent") or 0)
            except (TypeError, ValueError):
                raise serializers.ValidationError("Percent must be a number.")
            clean.append({"label": str(row["label"]).strip(), "percent": pct})
        if clean and round(sum(r["percent"] for r in clean), 2) != 100:
            raise serializers.ValidationError("Payment stages must add up to 100%.")
        return clean


class QuotationListSerializer(serializers.ModelSerializer):
    status_label = serializers.CharField(source="get_status_display", read_only=True)
    item_count = serializers.IntegerField(source="items.count", read_only=True)
    lead_name = serializers.CharField(source="lead.name", read_only=True, default=None)

    class Meta:
        model = Quotation
        fields = [
            "id", "number", "lead", "lead_name", "status", "status_label", "date", "valid_until", "customer_name",
            "title", "total", "item_count", "revision_of", "created_at",
        ]


class QuotationSerializer(serializers.ModelSerializer):
    customer_name = NameField(max_length=160)
    items = QuotationItemSerializer(many=True)
    payment_schedule = ScheduleField(required=False)
    status_label = serializers.CharField(source="get_status_display", read_only=True)
    revision_number = serializers.CharField(source="revision_of.number", read_only=True, default=None)
    created_by_name = serializers.CharField(source="created_by.full_name", read_only=True, default=None)
    lead = serializers.PrimaryKeyRelatedField(queryset=Lead.objects.all(), allow_null=True, required=False)

    class Meta:
        model = Quotation
        fields = [
            "id", "number", "lead", "status", "status_label", "date", "valid_until", "revision_of", "revision_number",
            "customer_name", "customer_phone", "customer_email", "customer_gstin", "site_address",
            "title", "business_line", "property_type", "tax_mode", "extra_discount",
            "payment_schedule", "delivery", "warranty", "exclusions", "terms", "notes",
            "subtotal", "discount_total", "taxable_total", "cgst_total", "sgst_total", "igst_total", "round_off", "total",
            "items", "sent_at", "created_by_name", "created_at", "updated_at",
        ]
        read_only_fields = [
            "number", "status", "revision_of", "subtotal", "discount_total", "taxable_total", "cgst_total", "sgst_total",
            "igst_total", "round_off", "total", "sent_at", "created_at", "updated_at",
        ]

    validate_customer_gstin = staticmethod(drf(validate_gstin))
    validate_customer_phone = staticmethod(drf(validate_any_phone))

    def validate_items(self, items):
        for i, it in enumerate(items, 1):
            gross = it.get("quantity", 0) * it.get("rate", 0)
            if it.get("discount", 0) > gross:
                raise serializers.ValidationError(f"Item {i}: discount can't be more than quantity × rate.")
        return items

    def validate(self, attrs):
        # On a partial update, check against the saved value of whichever date wasn't sent.
        date = attrs.get("date", getattr(self.instance, "date", None))
        valid_until = attrs.get("valid_until", getattr(self.instance, "valid_until", None))
        if date and valid_until and valid_until < date:
            raise serializers.ValidationError({"valid_until": "Valid-till date can't be before the quotation date."})
        return attrs


class QuotationProfileSerializer(serializers.ModelSerializer):
    default_payment_schedule = ScheduleField(required=False)
    signatory = NameField(max_length=120)

    class Meta:
        model = QuotationProfile
        exclude = ["id", "created_at"]
        read_only_fields = ["updated_at"]
        extra_kwargs = {
            "valid_days": {"min_value": 1, "max_value": 365},
            "invoice_due_days": {"min_value": 0, "max_value": 365},
            "invoice_terms": {"max_length": 6000},
            "default_terms": {"max_length": 6000},
            "default_exclusions": {"max_length": 3000},
        }

    validate_gstin = staticmethod(drf(validate_gstin))

    @staticmethod
    def _prefix(value, example):
        value = value.strip().upper()
        if not re.fullmatch(r"[A-Z0-9][A-Z0-9-]{0,7}", value):
            raise serializers.ValidationError(f"Use up to 8 letters, numbers or dashes, e.g. {example}.")
        return value

    def validate_number_prefix(self, value):
        return self._prefix(value, "NI-QT")

    def validate_invoice_prefix(self, value):
        return self._prefix(value, "NI-INV")

    def validate_receipt_prefix(self, value):
        return self._prefix(value, "NI-RC")

    def validate_bank_ifsc(self, value):
        value = value.strip().upper()
        if value and not re.fullmatch(r"[A-Z]{4}0[A-Z0-9]{6}", value):
            raise serializers.ValidationError("An IFSC is 11 characters, e.g. SBIN0001234.")
        return value

    def validate_bank_account_number(self, value):
        value = re.sub(r"\s", "", value)
        if value and not re.fullmatch(r"\d{9,18}", value):
            raise serializers.ValidationError("Account numbers are 9–18 digits.")
        return value

    def validate_upi_id(self, value):
        value = value.strip()
        if value and not re.fullmatch(r"[\w.\-]{2,256}@[A-Za-z][A-Za-z0-9]{1,63}", value):
            raise serializers.ValidationError("A UPI ID looks like name@okhdfcbank.")
        return value

    def validate(self, attrs):
        current = {k: attrs.get(k, getattr(self.instance, k, "")) for k in ("number_prefix", "invoice_prefix", "receipt_prefix")}
        if len(set(current.values())) < 3:
            raise serializers.ValidationError({"invoice_prefix": "Quotation, invoice and receipt prefixes must all be different, so their numbers don't mix."})
        if (attrs.get("bank_account_number") or getattr(self.instance, "bank_account_number", "")) and not (
            attrs.get("bank_ifsc", getattr(self.instance, "bank_ifsc", ""))
        ):
            raise serializers.ValidationError({"bank_ifsc": "Add the IFSC so customers can pay by bank transfer."})
        return attrs
