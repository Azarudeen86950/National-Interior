from datetime import timedelta

from django.core.exceptions import ValidationError as DjangoValidationError
from django.db.models import Count, Prefetch, Q
from rest_framework.filters import SearchFilter
from django.utils import timezone
from django_filters import rest_framework as filters
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response

from apps.accounts.models import Role
from apps.core.permissions import RoleAccess

from . import serializers as s
from . import services
from .models import FollowUp, Lead, Task

TEAM = (Role.OWNER, Role.MANAGER, Role.STAFF)


def _drf(exc: DjangoValidationError):
    return ValidationError(exc.message_dict if hasattr(exc, "error_dict") else exc.messages)


class LeadFilter(filters.FilterSet):
    status = filters.MultipleChoiceFilter(choices=Lead.Status.choices)
    open = filters.BooleanFilter(method="filter_open")
    created_from = filters.DateFilter(field_name="created_at", lookup_expr="date__gte")
    created_to = filters.DateFilter(field_name="created_at", lookup_expr="date__lte")

    class Meta:
        model = Lead
        fields = ["status", "source", "business_line", "assigned_to", "service"]

    def filter_open(self, qs, name, value):
        if value is None:
            return qs
        return qs.filter(status__in=Lead.OPEN_STATUSES) if value else qs.exclude(status__in=Lead.OPEN_STATUSES)


class LeadViewSet(viewsets.ModelViewSet):
    permission_classes = [RoleAccess]
    read_roles = TEAM
    write_roles = TEAM
    filterset_class = LeadFilter
    search_fields = ["name", "phone", "email", "location", "service_label", "message"]
    ordering_fields = ["created_at", "name", "status", "status_changed_at"]
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]

    def get_queryset(self):
        qs = Lead.objects.select_related("assigned_to", "service", "created_by")
        if self.action == "list":
            return qs.prefetch_related("follow_ups")
        return qs.prefetch_related(
            Prefetch("activities__created_by"),
            Prefetch("follow_ups", queryset=FollowUp.objects.select_related("assigned_to", "lead")),
        )

    def get_serializer_class(self):
        return s.LeadListSerializer if self.action == "list" else s.LeadSerializer

    def perform_create(self, serializer):
        data = dict(serializer.validated_data)
        lead = services.create_lead(user=self.request.user, **data)
        serializer.instance = lead

    def perform_destroy(self, instance):
        if self.request.user.role != Role.OWNER:
            raise PermissionDenied("Only the owner can delete enquiries.")
        instance.delete()

    @action(detail=False)
    def counts(self, request):
        """Enquiries per status, honouring the search / source / material filters (but not the status filter itself)."""
        params = request.query_params.copy()
        for key in ("status", "open", "page", "page_size"):
            params.pop(key, None)
        qs = LeadFilter(data=params, queryset=Lead.objects.all(), request=request).qs
        qs = SearchFilter().filter_queryset(request, qs, self)
        by_status = dict(qs.order_by().values_list("status").annotate(n=Count("id")))
        return Response(
            {
                "all": sum(by_status.values()),
                "open": sum(by_status.get(s, 0) for s in Lead.OPEN_STATUSES),
                **{s: by_status.get(s, 0) for s in Lead.Status.values},
            }
        )

    def _detail(self, lead):
        return Response(s.LeadSerializer(self.get_queryset().get(pk=lead.pk)).data)

    @action(detail=True, methods=["post"])
    def status(self, request, pk=None):
        lead = self.get_object()
        data = s.StatusChangeSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        try:
            services.change_status(lead, user=request.user, **data.validated_data)
        except DjangoValidationError as exc:
            raise _drf(exc)
        return self._detail(lead)

    @action(detail=True, methods=["post"])
    def assign(self, request, pk=None):
        lead = self.get_object()
        data = s.AssignSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        services.assign(lead, data.validated_data["assigned_to"], user=request.user)
        return self._detail(lead)

    @action(detail=True, methods=["post"])
    def activities(self, request, pk=None):
        lead = self.get_object()
        data = s.ActivityCreateSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        try:
            services.add_activity(lead, user=request.user, **data.validated_data)
        except DjangoValidationError as exc:
            raise _drf(exc)
        return self._detail(lead)

    @action(detail=True, methods=["post"], url_path="follow-ups")
    def follow_ups(self, request, pk=None):
        lead = self.get_object()
        data = s.FollowUpCreateSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        try:
            services.schedule_follow_up(lead, user=request.user, **data.validated_data)
        except DjangoValidationError as exc:
            raise _drf(exc)
        return self._detail(lead)


class FollowUpFilter(filters.FilterSet):
    when = filters.ChoiceFilter(
        method="filter_when",
        choices=[("overdue", "Overdue"), ("today", "Today"), ("upcoming", "Upcoming"), ("pending", "All pending"), ("done", "Done")],
    )
    mine = filters.BooleanFilter(method="filter_mine")

    class Meta:
        model = FollowUp
        fields = ["lead", "assigned_to", "kind"]

    def filter_when(self, qs, name, value):
        now = timezone.localtime()
        start = now.replace(hour=0, minute=0, second=0, microsecond=0)
        end = start + timedelta(days=1)
        pending = qs.filter(completed_at__isnull=True)
        return {
            "overdue": pending.filter(due_at__lt=start),
            "today": pending.filter(due_at__gte=start, due_at__lt=end),
            "upcoming": pending.filter(due_at__gte=end),
            "pending": pending,
            "done": qs.filter(completed_at__isnull=False).order_by("-completed_at"),
        }.get(value, qs)

    def filter_mine(self, qs, name, value):
        return qs.filter(assigned_to=self.request.user) if value else qs


class FollowUpViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    """List + complete. Follow-ups are scheduled from their enquiry (POST /crm/leads/{id}/follow-ups/)."""

    permission_classes = [RoleAccess]
    read_roles = TEAM
    write_roles = TEAM
    serializer_class = s.FollowUpSerializer
    filterset_class = FollowUpFilter
    http_method_names = ["get", "post", "head", "options"]

    def get_queryset(self):
        return FollowUp.objects.select_related("lead", "assigned_to")

    @action(detail=True, methods=["post"])
    def complete(self, request, pk=None):
        follow_up = self.get_object()
        data = s.CompleteFollowUpSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        try:
            services.complete_follow_up(follow_up, user=request.user, outcome=data.validated_data["outcome"])
        except DjangoValidationError as exc:
            raise _drf(exc)
        return Response(s.FollowUpSerializer(follow_up).data, status=status.HTTP_200_OK)


class TaskViewSet(viewsets.ModelViewSet):
    """To-dos for the dashboard's "My tasks" block.

    ?scope=mine (default) → assigned to me · ?scope=team → everyone's (owner/manager) ·
    ?status=open|done|all (default open, plus anything finished today so it can be un-ticked).
    PATCH {"done": true|false} ticks a task off or reopens it.
    """

    permission_classes = [RoleAccess]
    read_roles = TEAM
    write_roles = TEAM
    serializer_class = s.TaskSerializer
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]

    def get_queryset(self):
        user = self.request.user
        qs = Task.objects.select_related("assigned_to", "lead", "created_by")
        if self.action != "list":
            # Staff reach only their own tasks or ones they handed out; owner/manager reach all.
            return qs if user.role != Role.STAFF else qs.filter(Q(assigned_to=user) | Q(created_by=user))
        scope = self.request.query_params.get("scope", "mine")
        qs = qs if scope == "team" and user.role != Role.STAFF else qs.filter(assigned_to=user)
        status_ = self.request.query_params.get("status", "open")
        today = timezone.localtime().replace(hour=0, minute=0, second=0, microsecond=0)
        if status_ == "open":
            qs = qs.filter(Q(completed_at__isnull=True) | Q(completed_at__gte=today))
        elif status_ == "done":
            qs = qs.filter(completed_at__isnull=False).order_by("-completed_at")
        return qs

    def _apply_done(self, task, done):
        if done is None:
            return
        task.completed_at = timezone.now() if done else None
        task.save(update_fields=["completed_at", "updated_at"])

    def perform_create(self, serializer):
        data = dict(serializer.validated_data)
        done = data.pop("done", None)
        task = Task.objects.create(**{"assigned_to": self.request.user, **data}, created_by=self.request.user)
        self._apply_done(task, done)
        serializer.instance = task

    def perform_update(self, serializer):
        done = serializer.validated_data.pop("done", None)
        task = serializer.save()
        self._apply_done(task, done)

    def perform_destroy(self, instance):
        user = self.request.user
        if user.role == Role.STAFF and instance.created_by_id != user.pk:
            raise PermissionDenied("Only the person who added this task, or a manager, can delete it.")
        instance.delete()
