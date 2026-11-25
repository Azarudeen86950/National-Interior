from django.conf import settings
from django.db import models
from django.utils import timezone

from apps.core.models import BusinessLine, TimeStampedModel


class Lead(TimeStampedModel):
    """An enquiry — from the website form, the enquiry assistant, or entered by staff — moving through the sales pipeline."""

    class Status(models.TextChoices):
        NEW = "NEW", "New"
        CONTACTED = "CONTACTED", "Contacted"
        SITE_VISIT = "SITE_VISIT", "Site visit"
        QUOTATION_SENT = "QUOTATION_SENT", "Quotation sent"
        NEGOTIATION = "NEGOTIATION", "Negotiation"
        WON = "WON", "Won"
        LOST = "LOST", "Lost"

    OPEN_STATUSES = [Status.NEW, Status.CONTACTED, Status.SITE_VISIT, Status.QUOTATION_SENT, Status.NEGOTIATION]

    class Source(models.TextChoices):
        WEBSITE = "WEBSITE", "Website form"
        ASSISTANT = "ASSISTANT", "Website assistant"
        WHATSAPP = "WHATSAPP", "WhatsApp"
        PHONE = "PHONE", "Phone call"
        INSTAGRAM = "INSTAGRAM", "Instagram"
        WALK_IN = "WALK_IN", "Walk-in"
        REFERRAL = "REFERRAL", "Referral"
        OTHER = "OTHER", "Other"

    class PropertyType(models.TextChoices):
        APARTMENT = "APARTMENT", "Apartment"
        HOUSE = "HOUSE", "Independent house"
        VILLA = "VILLA", "Villa"
        COMMERCIAL = "COMMERCIAL", "Commercial / office"
        OTHER = "OTHER", "Other"

    name = models.CharField(max_length=120)
    phone = models.CharField(max_length=16, db_index=True, help_text="Normalised +91XXXXXXXXXX")
    email = models.EmailField(blank=True)
    location = models.CharField(max_length=160, blank=True)

    service = models.ForeignKey("website.Service", null=True, blank=True, on_delete=models.SET_NULL, related_name="leads")
    service_label = models.CharField(max_length=160, blank=True, help_text="What the customer picked / typed")
    business_line = models.CharField(max_length=10, choices=BusinessLine.choices, blank=True)
    property_type = models.CharField(max_length=12, choices=PropertyType.choices, blank=True)
    budget = models.CharField(max_length=60, blank=True)
    timeline = models.CharField(max_length=60, blank=True)
    message = models.TextField(blank=True)

    source = models.CharField(max_length=12, choices=Source.choices, default=Source.WEBSITE)
    source_page = models.CharField(max_length=200, blank=True)

    status = models.CharField(max_length=16, choices=Status.choices, default=Status.NEW, db_index=True)
    status_changed_at = models.DateTimeField(default=timezone.now)
    lost_reason = models.CharField(max_length=200, blank=True)
    quoted_amount = models.DecimalField(max_digits=12, decimal_places=0, null=True, blank=True)
    quotation_details = models.TextField(blank=True, help_text="What the quotation covers — items, finishes, validity")
    quotation_sent_at = models.DateTimeField(null=True, blank=True)

    assigned_to = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="assigned_leads"
    )
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["status", "-created_at"])]

    def __str__(self):
        return f"{self.name} — {self.service_label or 'enquiry'}"

    @property
    def is_open(self):
        return self.status in self.OPEN_STATUSES


class LeadActivity(models.Model):
    """Timeline entry on a lead. System entries are written automatically; the rest are staff notes."""

    class Kind(models.TextChoices):
        CREATED = "CREATED", "Enquiry received"
        STATUS = "STATUS", "Status changed"
        ASSIGNED = "ASSIGNED", "Assigned"
        NOTE = "NOTE", "Note"
        CALL = "CALL", "Call"
        WHATSAPP = "WHATSAPP", "WhatsApp"
        VISIT = "VISIT", "Site visit"
        FOLLOW_UP = "FOLLOW_UP", "Follow-up"

    MANUAL_KINDS = [Kind.NOTE, Kind.CALL, Kind.WHATSAPP, Kind.VISIT]

    lead = models.ForeignKey(Lead, on_delete=models.CASCADE, related_name="activities")
    kind = models.CharField(max_length=12, choices=Kind.choices)
    text = models.TextField(blank=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    created_at = models.DateTimeField(default=timezone.now, db_index=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        verbose_name_plural = "lead activities"

    def __str__(self):
        return f"{self.get_kind_display()}: {self.text[:40]}"


class FollowUp(TimeStampedModel):
    class Kind(models.TextChoices):
        CALL = "CALL", "Call"
        WHATSAPP = "WHATSAPP", "WhatsApp"
        SITE_VISIT = "SITE_VISIT", "Site visit"
        MEETING = "MEETING", "Meeting"
        QUOTATION = "QUOTATION", "Send quotation"

    lead = models.ForeignKey(Lead, on_delete=models.CASCADE, related_name="follow_ups")
    due_at = models.DateTimeField(db_index=True)
    kind = models.CharField(max_length=12, choices=Kind.choices, default=Kind.CALL)
    notes = models.CharField(max_length=300, blank=True)
    assigned_to = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="follow_ups"
    )
    completed_at = models.DateTimeField(null=True, blank=True)
    completed_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    outcome = models.CharField(max_length=300, blank=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")

    class Meta:
        ordering = ["completed_at", "due_at"]

    def __str__(self):
        return f"{self.get_kind_display()} with {self.lead.name}"


class Task(TimeStampedModel):
    """A to-do for someone on the team (managed from the dashboard's "My tasks" block), optionally about a lead."""

    title = models.CharField(max_length=200)
    notes = models.CharField(max_length=500, blank=True)
    due_date = models.DateField(null=True, blank=True, db_index=True)
    is_urgent = models.BooleanField(default=False)
    lead = models.ForeignKey(Lead, null=True, blank=True, on_delete=models.CASCADE, related_name="tasks")
    assigned_to = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="tasks")
    completed_at = models.DateTimeField(null=True, blank=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")

    class Meta:
        # Open first; then by due date (no date last), urgent first.
        ordering = [models.F("completed_at").desc(nulls_first=True), models.F("due_date").asc(nulls_last=True), "-is_urgent", "id"]

    def __str__(self):
        return self.title
