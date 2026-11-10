from django.contrib import admin

from .models import FollowUp, Lead, LeadActivity


class ActivityInline(admin.TabularInline):
    model = LeadActivity
    extra = 0
    readonly_fields = ["kind", "text", "created_by", "created_at"]


@admin.register(Lead)
class LeadAdmin(admin.ModelAdmin):
    list_display = ["name", "phone", "service_label", "status", "source", "assigned_to", "created_at"]
    list_filter = ["status", "source", "business_line"]
    search_fields = ["name", "phone", "email", "location"]
    inlines = [ActivityInline]


@admin.register(FollowUp)
class FollowUpAdmin(admin.ModelAdmin):
    list_display = ["lead", "kind", "due_at", "assigned_to", "completed_at"]
    list_filter = ["kind"]
