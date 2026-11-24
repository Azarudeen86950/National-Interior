from datetime import timedelta

from django.db.models import Avg, Count, Q, Sum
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
from apps.website.models import Project, Service, Testimonial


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
    """Today at a glance: headline numbers, what's due and the newest leads. Charts live on Business analytics."""

    permission_classes = [RoleAccess]
    read_roles = (Role.OWNER, Role.MANAGER, Role.STAFF)

    @extend_schema(responses=inline_serializer("Dashboard", {
        "kpis": serializers.DictField(), "due_follow_ups": FollowUpSerializer(many=True),
        "recent_leads": LeadListSerializer(many=True), "content": serializers.DictField(),
    }))
    def get(self, request):
        now = timezone.localtime()
        today = now.replace(hour=0, minute=0, second=0, microsecond=0)
        month_start = today.replace(day=1)

        leads = Lead.objects.all()
        won = leads.filter(status=Lead.Status.WON).count()
        closed = won + leads.filter(status=Lead.Status.LOST).count()
        pending = FollowUp.objects.filter(completed_at__isnull=True, lead__status__in=Lead.OPEN_STATUSES)
        due = pending.filter(due_at__lt=today + timedelta(days=1)).select_related("lead", "assigned_to")[:8]

        return Response(
            {
                "kpis": {
                    "total_leads": leads.count(),
                    "new_leads": leads.filter(status=Lead.Status.NEW).count(),
                    "open_leads": leads.filter(status__in=Lead.OPEN_STATUSES).count(),
                    "this_month": leads.filter(created_at__gte=month_start).count(),
                    "won": won,
                    "conversion_rate": round(won * 100 / closed, 1) if closed else None,
                    "overdue_follow_ups": pending.filter(due_at__lt=today).count(),
                    "today_follow_ups": pending.filter(due_at__gte=today, due_at__lt=today + timedelta(days=1)).count(),
                },
                "due_follow_ups": FollowUpSerializer(due, many=True).data,
                "recent_leads": LeadListSerializer(leads.prefetch_related("follow_ups").select_related("assigned_to")[:6], many=True).data,
                "content": {
                    "services": Service.objects.filter(is_published=True).count(),
                    "projects": Project.objects.filter(is_published=True).count(),
                    "testimonials": Testimonial.objects.filter(is_published=True).count(),
                },
            }
        )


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
