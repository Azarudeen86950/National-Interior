"""CRM business rules. Views and the public enquiry form go through these functions
so every change leaves a trail in the lead's timeline."""

from django.core.exceptions import ValidationError
from django.db import transaction
from django.utils import timezone

from .models import FollowUp, Lead, LeadActivity


def record(lead: Lead, kind: str, text: str = "", user=None) -> LeadActivity:
    return LeadActivity.objects.create(lead=lead, kind=kind, text=text, created_by=user)


@transaction.atomic
def create_lead(*, user=None, **data) -> Lead:
    lead = Lead.objects.create(**data, created_by=user)
    returning = Lead.objects.filter(phone=lead.phone).exclude(pk=lead.pk).exists()
    text = f"Enquiry received via {lead.get_source_display()}"
    if returning:
        text += " · this number has enquired before"
    record(lead, LeadActivity.Kind.CREATED, text, user)
    return lead


# Details a returning customer can update by enquiring again. Phone is the match key, so it never changes here.
ENQUIRY_FIELDS = [
    "name", "email", "location", "service", "service_label", "business_line", "property_type",
    "budget", "timeline", "message", "source", "source_page",
]


@transaction.atomic
def submit_enquiry(**data) -> tuple[Lead, bool]:
    """Website enquiry: one record per customer, matched on the normalised phone number.

    A new number creates a lead. A known number updates that customer's most recent lead with only
    the details that are filled in and different, and reopens it as New if it was Won or Lost.
    Returns (lead, created).
    """
    lead = Lead.objects.select_for_update().filter(phone=data["phone"]).order_by("-created_at", "-pk").first()
    if lead is None:
        return create_lead(**data), True

    changed = []
    for field in ENQUIRY_FIELDS:
        new = data.get(field)
        if new in (None, ""):
            continue  # a blank answer never wipes what we already know
        if new != getattr(lead, field):
            setattr(lead, field, new)
            changed.append(field)
    if changed:
        lead.save(update_fields=[*changed, "updated_at"])

    text = f"Enquired again via {Lead.Source(data.get('source') or Lead.Source.WEBSITE).label}"
    labels = [str(Lead._meta.get_field(f).verbose_name) for f in changed if f not in ("message", "source", "source_page")]
    text += f" · updated {', '.join(labels)}" if labels else " · no new details"
    if "message" in changed:
        text += f"\nMessage: {lead.message}"
    record(lead, LeadActivity.Kind.CREATED, text)

    if not lead.is_open:
        change_status(lead, Lead.Status.NEW, note="Reopened: the customer enquired again from the website.")
    return lead, False


def _rupees(amount) -> str:
    """Indian digit grouping: 1234567 → ₹12,34,567."""
    s = str(int(amount))
    head, tail = s[:-3], s[-3:]
    groups = []
    while len(head) > 2:
        groups.insert(0, head[-2:])
        head = head[:-2]
    if head:
        groups.insert(0, head)
    return "₹" + ",".join([*groups, tail])


@transaction.atomic
def change_status(
    lead: Lead, status: str, *, user=None, lost_reason: str = "", note: str = "", quoted_amount=None, quotation_details=None
) -> Lead:
    if status not in Lead.Status.values:
        raise ValidationError({"status": "Unknown status."})
    if status == lead.status:
        return lead
    if status == Lead.Status.LOST and not lost_reason.strip():
        raise ValidationError({"lost_reason": "Please say why the lead was lost."})
    if status == Lead.Status.QUOTATION_SENT and quoted_amount is None and lead.quoted_amount is None:
        raise ValidationError({"quoted_amount": "Enter the quoted amount."})

    old = lead.get_status_display()
    lead.status = status
    lead.status_changed_at = timezone.now()
    lead.lost_reason = lost_reason.strip() if status == Lead.Status.LOST else ""
    fields = ["status", "status_changed_at", "lost_reason", "updated_at"]
    if quoted_amount is not None:
        lead.quoted_amount = quoted_amount
        fields.append("quoted_amount")
    if quotation_details is not None and quotation_details.strip():
        lead.quotation_details = quotation_details.strip()
        fields.append("quotation_details")
    if status == Lead.Status.QUOTATION_SENT:
        lead.quotation_sent_at = timezone.now()
        fields.append("quotation_sent_at")
    lead.save(update_fields=fields)

    text = f"{old} → {lead.get_status_display()}"
    if status == Lead.Status.QUOTATION_SENT:
        text += f". Quoted {_rupees(lead.quoted_amount)}"
    if lead.lost_reason:
        text += f". Reason: {lead.lost_reason}"
    if note.strip():
        text += f"\n{note.strip()}"
    record(lead, LeadActivity.Kind.STATUS, text, user)

    if status in (Lead.Status.LOST, Lead.Status.WON):
        # Nothing left to chase.
        lead.follow_ups.filter(completed_at__isnull=True).delete()
    return lead


@transaction.atomic
def assign(lead: Lead, assignee, *, user=None) -> Lead:
    if lead.assigned_to_id == (assignee.pk if assignee else None):
        return lead
    lead.assigned_to = assignee
    lead.save(update_fields=["assigned_to", "updated_at"])
    lead.follow_ups.filter(completed_at__isnull=True).update(assigned_to=assignee, updated_at=timezone.now())
    record(lead, LeadActivity.Kind.ASSIGNED, f"Assigned to {assignee.full_name if assignee else 'nobody'}", user)
    return lead


def add_activity(lead: Lead, kind: str, text: str, *, user=None) -> LeadActivity:
    if kind not in LeadActivity.MANUAL_KINDS:
        raise ValidationError({"kind": "Choose note, call, WhatsApp or site visit."})
    if not text.strip():
        raise ValidationError({"text": "Write something first."})
    return record(lead, kind, text.strip(), user)


@transaction.atomic
def schedule_follow_up(lead: Lead, *, user=None, **data) -> FollowUp:
    if not lead.is_open:
        raise ValidationError("This enquiry is closed. Reopen it before scheduling a follow-up.")
    data.setdefault("assigned_to", lead.assigned_to or user)
    follow_up = FollowUp.objects.create(lead=lead, created_by=user, **data)
    when = timezone.localtime(follow_up.due_at).strftime("%d %b, %I:%M %p")
    record(lead, LeadActivity.Kind.FOLLOW_UP, f"{follow_up.get_kind_display()} scheduled for {when}", user)
    return follow_up


@transaction.atomic
def complete_follow_up(follow_up: FollowUp, *, user=None, outcome: str = "") -> FollowUp:
    if follow_up.completed_at:
        raise ValidationError("This follow-up is already done.")
    follow_up.completed_at = timezone.now()
    follow_up.completed_by = user
    follow_up.outcome = outcome.strip()
    follow_up.save(update_fields=["completed_at", "completed_by", "outcome", "updated_at"])
    text = f"{follow_up.get_kind_display()} done"
    if follow_up.outcome:
        text += f": {follow_up.outcome}"
    record(follow_up.lead, LeadActivity.Kind.FOLLOW_UP, text, user)
    return follow_up
