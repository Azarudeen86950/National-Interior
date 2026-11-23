from rest_framework import serializers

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

    def validate(self, attrs):
        # On a partial update, check against the saved value of whichever date wasn't sent.
        date = attrs.get("date", getattr(self.instance, "date", None))
        valid_until = attrs.get("valid_until", getattr(self.instance, "valid_until", None))
        if date and valid_until and valid_until < date:
            raise serializers.ValidationError({"valid_until": "Valid-till date can't be before the quotation date."})
        return attrs


class QuotationProfileSerializer(serializers.ModelSerializer):
    default_payment_schedule = ScheduleField(required=False)

    class Meta:
        model = QuotationProfile
        exclude = ["id", "created_at"]
        read_only_fields = ["updated_at"]
