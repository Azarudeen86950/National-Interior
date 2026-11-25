from datetime import datetime, timedelta

from django.utils import timezone
from rest_framework import serializers

from apps.accounts.models import Role, User
from apps.core.fields import IndianPhoneField, NameField

from .models import FollowUp, Lead, LeadActivity, Task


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
    assigned_to_name = serializers.CharField(source="assigned_to.full_name", read_only=True, default=None)
    is_done = serializers.SerializerMethodField()

    class Meta:
        model = FollowUp
        fields = [
            "id", "lead", "lead_name", "lead_phone", "due_at", "kind", "kind_label", "notes",
            "assigned_to", "assigned_to_name", "completed_at", "outcome", "is_done", "created_at",
        ]
        read_only_fields = ["completed_at", "outcome"]

    def get_is_done(self, obj) -> bool:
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

    def get_next_follow_up(self, obj) -> datetime | None:
        pending = [f for f in obj.follow_ups.all() if f.completed_at is None]
        return min((f.due_at for f in pending), default=None)


class LeadSerializer(serializers.ModelSerializer):
    """Full lead for the detail page and for create/edit by staff."""

    name = NameField(max_length=120)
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
            "lost_reason", "quoted_amount", "quotation_details", "assigned_to", "assigned_to_name", "created_by_name",
            "created_at", "updated_at", "activities", "follow_ups",
        ]
        read_only_fields = ["status", "status_changed_at", "lost_reason", "source_page"]
        extra_kwargs = {"message": {"max_length": 3000}, "quotation_details": {"max_length": 2000}}


class StatusChangeSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=Lead.Status.choices)
    lost_reason = serializers.CharField(max_length=200, required=False, allow_blank=True, default="")
    note = serializers.CharField(max_length=2000, required=False, allow_blank=True, default="")
    quoted_amount = serializers.DecimalField(max_digits=12, decimal_places=0, min_value=1, required=False, allow_null=True, default=None)
    quotation_details = serializers.CharField(required=False, allow_blank=True, default=None, allow_null=True)


class AssignSerializer(serializers.Serializer):
    assigned_to = serializers.PrimaryKeyRelatedField(queryset=User.objects.filter(is_active=True), allow_null=True)


class ActivityCreateSerializer(serializers.Serializer):
    kind = serializers.ChoiceField(choices=[(k, LeadActivity.Kind(k).label) for k in LeadActivity.MANUAL_KINDS])
    text = serializers.CharField(max_length=2000)


class FollowUpCreateSerializer(serializers.Serializer):
    due_at = serializers.DateTimeField()
    kind = serializers.ChoiceField(choices=FollowUp.Kind.choices, default=FollowUp.Kind.CALL)
    notes = serializers.CharField(max_length=300, required=False, allow_blank=True, default="")
    assigned_to = serializers.PrimaryKeyRelatedField(queryset=User.objects.filter(is_active=True), allow_null=True, required=False)

    def validate_due_at(self, value):
        # A few minutes' grace so "now" picked on a slow form still saves.
        if value < timezone.now() - timedelta(minutes=5):
            raise serializers.ValidationError("Pick a time in the future.")
        return value


class CompleteFollowUpSerializer(serializers.Serializer):
    outcome = serializers.CharField(max_length=300, required=False, allow_blank=True, default="")


class TaskSerializer(serializers.ModelSerializer):
    done = serializers.BooleanField(required=False, write_only=True)
    is_done = serializers.SerializerMethodField()
    assigned_to = serializers.PrimaryKeyRelatedField(queryset=User.objects.filter(is_active=True), required=False)
    assigned_to_name = serializers.CharField(source="assigned_to.full_name", read_only=True)
    created_by_name = serializers.CharField(source="created_by.full_name", read_only=True, default=None)
    lead = serializers.PrimaryKeyRelatedField(queryset=Lead.objects.all(), required=False, allow_null=True)
    lead_name = serializers.CharField(source="lead.name", read_only=True, default=None)

    class Meta:
        model = Task
        fields = [
            "id", "title", "notes", "due_date", "is_urgent", "lead", "lead_name", "assigned_to", "assigned_to_name",
            "created_by_name", "done", "is_done", "completed_at", "created_at",
        ]
        read_only_fields = ["completed_at", "created_at"]

    def get_is_done(self, obj) -> bool:
        return obj.completed_at is not None

    def validate_title(self, value):
        value = " ".join(value.split())
        if len(value) < 2:
            raise serializers.ValidationError("Say what needs doing.")
        return value

    def validate_due_date(self, value):
        # Past dates are fine when editing (an overdue task), but a new task can't start overdue.
        if value and self.instance is None and value < timezone.localdate():
            raise serializers.ValidationError("Pick today or a later date.")
        return value

    def validate_assigned_to(self, user):
        me = self.context["request"].user
        if user != me and me.role == Role.STAFF:
            raise serializers.ValidationError("Only the owner or a manager can give tasks to others.")
        return user
