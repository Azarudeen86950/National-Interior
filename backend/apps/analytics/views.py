from datetime import timedelta

from django.db.models import Count, Q
from django.db.models.functions import TruncMonth
from django.utils import timezone
from drf_spectacular.utils import extend_schema, inline_serializer
from rest_framework import serializers
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import Role
from apps.core.permissions import RoleAccess
from apps.crm.models import FollowUp, Lead
from apps.crm.serializers import FollowUpSerializer, LeadListSerializer
from apps.website.models import BlogPost, Project, Service, Testimonial


def _labelled(qs, field, choices):
    labels = dict(choices)
    rows = qs.values(field).annotate(count=Count("id")).order_by("-count")
    return [{"key": r[field] or "", "label": labels.get(r[field], "Not specified"), "count": r["count"]} for r in rows]


class DashboardView(APIView):
    permission_classes = [RoleAccess]
    read_roles = (Role.OWNER, Role.MANAGER, Role.STAFF)

    @extend_schema(responses=inline_serializer("Dashboard", {
        "kpis": serializers.DictField(), "by_status": serializers.ListField(child=serializers.DictField()),
        "by_source": serializers.ListField(child=serializers.DictField()), "by_line": serializers.ListField(child=serializers.DictField()),
        "by_service": serializers.ListField(child=serializers.DictField()), "monthly": serializers.ListField(child=serializers.DictField()),
        "due_follow_ups": FollowUpSerializer(many=True), "recent_leads": LeadListSerializer(many=True), "content": serializers.DictField(),
    }))
    def get(self, request):
        now = timezone.localtime()
        today = now.replace(hour=0, minute=0, second=0, microsecond=0)
        month_start = today.replace(day=1)
        year_ago = (month_start - timedelta(days=330)).replace(day=1)

        leads = Lead.objects.all()
        total = leads.count()
        won = leads.filter(status=Lead.Status.WON).count()
        lost = leads.filter(status=Lead.Status.LOST).count()
        closed = won + lost

        monthly_rows = (
            leads.filter(created_at__gte=year_ago)
            .annotate(month=TruncMonth("created_at"))
            .values("month")
            .annotate(count=Count("id"), won=Count("id", filter=Q(status=Lead.Status.WON)))
            .order_by("month")
        )
        by_month = {r["month"].strftime("%Y-%m"): r for r in monthly_rows}
        monthly = []
        cursor = year_ago
        while cursor <= month_start:
            key = cursor.strftime("%Y-%m")
            row = by_month.get(key)
            monthly.append({"month": key, "label": cursor.strftime("%b %y"), "count": row["count"] if row else 0, "won": row["won"] if row else 0})
            cursor = (cursor + timedelta(days=32)).replace(day=1)

        pending = FollowUp.objects.filter(completed_at__isnull=True, lead__status__in=Lead.OPEN_STATUSES)
        due = pending.filter(due_at__lt=today + timedelta(days=1)).select_related("lead", "assigned_to")[:8]

        services = (
            leads.exclude(service_label="").values("service_label").annotate(count=Count("id")).order_by("-count")[:6]
        )

        return Response(
            {
                "kpis": {
                    "total_leads": total,
                    "new_leads": leads.filter(status=Lead.Status.NEW).count(),
                    "open_leads": leads.filter(status__in=Lead.OPEN_STATUSES).count(),
                    "this_month": leads.filter(created_at__gte=month_start).count(),
                    "won": won,
                    "conversion_rate": round(won * 100 / closed, 1) if closed else None,
                    "overdue_follow_ups": pending.filter(due_at__lt=today).count(),
                    "today_follow_ups": pending.filter(due_at__gte=today, due_at__lt=today + timedelta(days=1)).count(),
                },
                "by_status": _labelled(leads, "status", Lead.Status.choices),
                "by_source": _labelled(leads, "source", Lead.Source.choices),
                "by_line": _labelled(leads, "business_line", Lead._meta.get_field("business_line").choices),
                "by_service": [{"label": r["service_label"], "count": r["count"]} for r in services],
                "monthly": monthly,
                "due_follow_ups": FollowUpSerializer(due, many=True).data,
                "recent_leads": LeadListSerializer(leads.prefetch_related("follow_ups").select_related("assigned_to")[:6], many=True).data,
                "content": {
                    "services": Service.objects.filter(is_published=True).count(),
                    "projects": Project.objects.filter(is_published=True).count(),
                    "testimonials": Testimonial.objects.filter(is_published=True).count(),
                    "posts": BlogPost.objects.filter(is_published=True).count(),
                },
            }
        )
