from rest_framework import serializers

from apps.accounts.models import User
from apps.core.fields import IndianPhoneField

from .models import FollowUp, Lead, LeadActivity


class LeadActivitySerializer(serializers.ModelSerializer):
    kind_label = serializers.CharField(source="get_kind_display", read_only=True)
    created_by_name = serializers.CharField(source="created_by.full_name", read_only=True, default=None)

    class Meta:
        model = LeadActivity
        fields = ["id", "kind", "kind_label", "text", "created_by_name", "created_at"]


class FollowUpSerializer(serializers.ModelSerializer):
    kind_label = serializers.CharField(source="get_kind_display", read_only=True)
    lead_name = serializers.CharField(source="lead.name", read_only=True)
    lead_phone = serializers.CharField(source="lead.phone", read_only=True)
    lead_status = serializers.CharField(source="lead.status", read_only=True)
    assigned_to_name = serializers.CharField(source="assigned_to.full_name", read_only=True, default=None)
    completed_by_name = serializers.CharField(source="completed_by.full_name", read_only=True, default=None)
    is_done = serializers.SerializerMethodField()

    class Meta:
        model = FollowUp
        fields = [
            "id", "lead", "lead_name", "lead_phone", "lead_status", "due_at", "kind", "kind_label", "notes",
            "assigned_to", "assigned_to_name", "completed_at", "completed_by_name", "outcome", "is_done", "created_at",
        ]
        read_only_fields = ["completed_at", "outcome"]

    def get_is_done(self, obj):
        return obj.completed_at is not None


class LeadListSerializer(serializers.ModelSerializer):
    status_label = serializers.CharField(source="get_status_display", read_only=True)
    source_label = serializers.CharField(source="get_source_display", read_only=True)
    business_line_label = serializers.CharField(source="get_business_line_display", read_only=True)
    assigned_to_name = serializers.CharField(source="assigned_to.full_name", read_only=True, default=None)
    next_follow_up = serializers.SerializerMethodField()

    class Meta:
        model = Lead
        fields = [
            "id", "name", "phone", "location", "service_label", "business_line", "business_line_label",
            "status", "status_label", "source", "source_label", "assigned_to", "assigned_to_name",
            "budget", "quoted_amount", "next_follow_up", "created_at",
        ]

    def get_next_follow_up(self, obj):
        pending = [f for f in obj.follow_ups.all() if f.completed_at is None]
        return min((f.due_at for f in pending), default=None)


class LeadSerializer(serializers.ModelSerializer):
    """Full lead for the detail page and for create/edit by staff."""

    phone = IndianPhoneField()
    status_label = serializers.CharField(source="get_status_display", read_only=True)
    source_label = serializers.CharField(source="get_source_display", read_only=True)
    business_line_label = serializers.CharField(source="get_business_line_display", read_only=True)
    property_type_label = serializers.CharField(source="get_property_type_display", read_only=True)
    assigned_to_name = serializers.CharField(source="assigned_to.full_name", read_only=True, default=None)
    service_title = serializers.CharField(source="service.title", read_only=True, default=None)
    created_by_name = serializers.CharField(source="created_by.full_name", read_only=True, default=None)
    activities = LeadActivitySerializer(many=True, read_only=True)
    follow_ups = FollowUpSerializer(many=True, read_only=True)
    assigned_to = serializers.PrimaryKeyRelatedField(queryset=User.objects.filter(is_active=True), allow_null=True, required=False)

    class Meta:
        model = Lead
        fields = [
            "id", "name", "phone", "email", "location", "service", "service_title", "service_label",
            "business_line", "business_line_label", "property_type", "property_type_label", "budget", "timeline",
            "message", "source", "source_label", "source_page", "status", "status_label", "status_changed_at",
            "lost_reason", "quoted_amount", "quotation_details", "quotation_sent_at", "assigned_to", "assigned_to_name", "created_by_name",
            "created_at", "updated_at", "activities", "follow_ups",
        ]
        read_only_fields = ["status", "status_changed_at", "lost_reason", "source_page", "quotation_sent_at"]


class StatusChangeSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=Lead.Status.choices)
    lost_reason = serializers.CharField(required=False, allow_blank=True, default="")
    note = serializers.CharField(required=False, allow_blank=True, default="")
    quoted_amount = serializers.DecimalField(max_digits=12, decimal_places=0, min_value=0, required=False, allow_null=True, default=None)
    quotation_details = serializers.CharField(required=False, allow_blank=True, default=None, allow_null=True)


class AssignSerializer(serializers.Serializer):
    assigned_to = serializers.PrimaryKeyRelatedField(queryset=User.objects.filter(is_active=True), allow_null=True)


class ActivityCreateSerializer(serializers.Serializer):
    kind = serializers.ChoiceField(choices=[(k, LeadActivity.Kind(k).label) for k in LeadActivity.MANUAL_KINDS])
    text = serializers.CharField()


class FollowUpCreateSerializer(serializers.Serializer):
    due_at = serializers.DateTimeField()
    kind = serializers.ChoiceField(choices=FollowUp.Kind.choices, default=FollowUp.Kind.CALL)
    notes = serializers.CharField(required=False, allow_blank=True, default="")
    assigned_to = serializers.PrimaryKeyRelatedField(queryset=User.objects.filter(is_active=True), allow_null=True, required=False)


class CompleteFollowUpSerializer(serializers.Serializer):
    outcome = serializers.CharField(required=False, allow_blank=True, default="")
