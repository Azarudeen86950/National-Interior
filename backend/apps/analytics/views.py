from datetime import timedelta

from django.db.models import Avg, Count, F, Q, Sum
from django.db.models.functions import TruncMonth
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema, inline_serializer
from rest_framework import serializers
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import Role
from apps.core.permissions import RoleAccess
from apps.crm.models import FollowUp, Lead, LeadActivity
from apps.crm.serializers import FollowUpSerializer, LeadListSerializer
from apps.quotations.models import Quotation


def _labelled(qs, field, choices):
    labels = dict(choices)
    rows = qs.values(field).annotate(count=Count("id")).order_by("-count")
    return [{"key": r[field] or "", "label": labels.get(r[field], "Not specified"), "count": r["count"]} for r in rows]


def _month_starts(months):
    """First day of each of the last `months` months, oldest first (current month included)."""
    first = timezone.localtime().replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    out = [first]
    for _ in range(months - 1):
        out.insert(0, (out[0] - timedelta(days=1)).replace(day=1))
    return out


def _series(qs, date_field, starts, **aggregates):
    """Per-month aggregates over `starts`, with empty months filled in as zeros."""
    rows = qs.filter(**{f"{date_field}__gte": starts[0]}).annotate(m=TruncMonth(date_field)).values("m").annotate(**aggregates).order_by("m")
    by_month = {r["m"].strftime("%Y-%m"): r for r in rows}
    out = []
    for start in starts:
        row = by_month.get(start.strftime("%Y-%m"), {})
        out.append({"month": start.strftime("%Y-%m"), "label": start.strftime("%b %y"), **{k: row.get(k) or 0 for k in aggregates}})
    return out


class DashboardView(APIView):
    """Today at a glance: the headline blocks, my follow-ups due and leads waiting for a first call. Charts live on Business analytics."""

    permission_classes = [RoleAccess]
    read_roles = (Role.OWNER, Role.MANAGER, Role.STAFF)

    @extend_schema(responses=inline_serializer("Dashboard", {
        "kpis": serializers.DictField(), "money": serializers.DictField(allow_null=True),
        "my_follow_ups": FollowUpSerializer(many=True), "waiting_first_call": LeadListSerializer(many=True),
    }))
    def get(self, request):
        from apps.billing.models import Expense, Invoice, Receipt
        from apps.crm.models import Task

        user = request.user
        now = timezone.localtime()
        today = now.replace(hour=0, minute=0, second=0, microsecond=0)
        tomorrow = today + timedelta(days=1)
        month_start = today.replace(day=1)

        leads = Lead.objects.all()
        pending = FollowUp.objects.filter(completed_at__isnull=True, lead__status__in=Lead.OPEN_STATUSES)
        mine_due = pending.filter(assigned_to=user, due_at__lt=tomorrow).select_related("lead", "assigned_to").order_by("due_at")
        my_tasks = Task.objects.filter(assigned_to=user, completed_at__isnull=True)
        waiting = leads.filter(status=Lead.Status.NEW).select_related("assigned_to").prefetch_related("follow_ups").order_by("created_at")

        data = {
            "kpis": {
                "new_enquiries": leads.filter(created_at__gte=today - timedelta(days=6)).count(),
                "new_today": leads.filter(created_at__gte=today).count(),
                "new_leads": waiting.count(),  # sidebar badge: leads still waiting for a first call
                "team_follow_ups_today": pending.filter(due_at__gte=today, due_at__lt=tomorrow).count(),
                "today_follow_ups": pending.filter(due_at__gte=today, due_at__lt=tomorrow).count(),
                "overdue_follow_ups": pending.filter(due_at__lt=today).count(),
                "my_tasks_today": my_tasks.filter(due_date__lte=today.date()).count(),
                "my_tasks_overdue": my_tasks.filter(due_date__lt=today.date()).count(),
                "my_tasks_open": my_tasks.count(),
            },
            "money": None,
            "my_follow_ups": FollowUpSerializer(mine_due[:12], many=True).data,
            "my_follow_ups_count": mine_due.count(),
            "waiting_first_call": LeadListSerializer(waiting[:8], many=True).data,
            "waiting_first_call_count": waiting.count(),
        }
        if user.role in (Role.OWNER, Role.MANAGER):
            day = today.date()
            issued = Invoice.objects.filter(status=Invoice.Status.ISSUED)
            unpaid = issued.filter(amount_paid__lt=F("total"))
            month_inv = issued.filter(date__gte=month_start.date(), date__lte=day)
            out_tax = month_inv.aggregate(t=Sum(F("cgst_total") + F("sgst_total") + F("igst_total")))["t"] or 0
            in_tax = Expense.objects.filter(date__gte=month_start.date(), date__lte=day).aggregate(t=Sum("gst_amount"))["t"] or 0
            data["money"] = {
                "to_collect": unpaid.aggregate(t=Sum(F("total") - F("amount_paid")))["t"] or 0,
                "to_collect_invoices": unpaid.count(),
                "overdue": unpaid.filter(due_date__lt=day).aggregate(t=Sum(F("total") - F("amount_paid")))["t"] or 0,
                "collected_month": Receipt.objects.filter(date__gte=month_start.date(), date__lte=day).aggregate(t=Sum("amount"))["t"] or 0,
                "invoiced_month": month_inv.aggregate(t=Sum("total"))["t"] or 0,
                "invoices_month": month_inv.count(),
                "gst_output_month": out_tax,
                "gst_input_month": in_tax,
                "gst_payable_month": out_tax - in_tax,
                "month_label": now.strftime("%B"),
            }
        return Response(data)


PERIODS = (3, 6, 12, 24)


class BusinessAnalyticsView(APIView):
    """Every chart in one place: leads over time, pipeline, sources, services and quotations (?months=3|6|12|24)."""

    permission_classes = [RoleAccess]
    read_roles = (Role.OWNER, Role.MANAGER, Role.STAFF)

    @extend_schema(parameters=[OpenApiParameter("months", int, enum=PERIODS)], responses={200: OpenApiTypes.OBJECT})
    def get(self, request):
        months = int(request.query_params.get("months", 12)) if request.query_params.get("months", "12").isdigit() else 12
        months = months if months in PERIODS else 12
        starts = _month_starts(months)
        since = starts[0]

        all_leads = Lead.objects.all()
        leads = all_leads.filter(created_at__gte=since)
        total = leads.count()
        won = leads.filter(status=Lead.Status.WON).count()
        lost = leads.filter(status=Lead.Status.LOST).count()
        reached = {
            # How far leads from this period got: each stage counts everyone who reached it or went past it.
            "Enquiries": total,
            "Contacted": leads.exclude(status=Lead.Status.NEW).count(),
            "Site visit": leads.filter(Q(status__in=[Lead.Status.SITE_VISIT, Lead.Status.QUOTATION_SENT, Lead.Status.NEGOTIATION, Lead.Status.WON]) | Q(activities__kind=LeadActivity.Kind.VISIT)).distinct().count(),
            "Quotation sent": leads.filter(Q(status__in=[Lead.Status.QUOTATION_SENT, Lead.Status.NEGOTIATION, Lead.Status.WON]) | Q(quotation_sent_at__isnull=False)).distinct().count(),
            "Won": won,
        }

        quotes = Quotation.objects.filter(date__gte=since.date())
        q_status = {r["status"]: r for r in quotes.values("status").annotate(count=Count("id"), value=Sum("total"))}
        services = leads.exclude(service_label="").values("service_label").annotate(count=Count("id")).order_by("-count")[:8]
        won_values = leads.filter(status=Lead.Status.WON, quoted_amount__isnull=False).aggregate(avg=Avg("quoted_amount"), total=Sum("quoted_amount"))

        return Response(
            {
                "months": months,
                "kpis": {
                    "leads": total,
                    "won": won,
                    "lost": lost,
                    "open": all_leads.filter(status__in=Lead.OPEN_STATUSES).count(),
                    "win_rate": round(won * 100 / (won + lost), 1) if won + lost else None,
                    "quotations": quotes.count(),
                    "quoted_value": quotes.exclude(status=Quotation.Status.DRAFT).aggregate(v=Sum("total"))["v"] or 0,
                    "accepted_value": quotes.filter(status=Quotation.Status.ACCEPTED).aggregate(v=Sum("total"))["v"] or 0,
                    "avg_deal": round(won_values["avg"] or 0),
                },
                "monthly_leads": _series(
                    all_leads, "created_at", starts,
                    count=Count("id"), won=Count("id", filter=Q(status=Lead.Status.WON)), lost=Count("id", filter=Q(status=Lead.Status.LOST)),
                ),
                "pipeline": [r for r in _labelled(all_leads.filter(status__in=Lead.OPEN_STATUSES), "status", Lead.Status.choices)],
                "funnel": [{"label": k, "count": v} for k, v in reached.items()],
                "by_status": _labelled(leads, "status", Lead.Status.choices),
                "by_source": _labelled(leads, "source", Lead.Source.choices),
                "by_line": _labelled(leads, "business_line", Lead._meta.get_field("business_line").choices),
                "by_property": _labelled(leads, "property_type", Lead.PropertyType.choices),
                "by_service": [{"label": r["service_label"], "count": r["count"]} for r in services],
                "monthly_quotations": _series(
                    Quotation.objects.all(), "date", starts,
                    count=Count("id"), value=Sum("total", filter=~Q(status=Quotation.Status.DRAFT)),
                    accepted=Sum("total", filter=Q(status=Quotation.Status.ACCEPTED)),
                ),
                "quotations_by_status": [
                    {"key": k, "label": label, "count": q_status.get(k, {}).get("count", 0), "value": q_status.get(k, {}).get("value") or 0}
                    for k, label in Quotation.Status.choices
                ],
            }
        )
