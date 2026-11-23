from django.core.exceptions import ValidationError as DjangoValidationError
from django.http import HttpResponse
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema, inline_serializer
from rest_framework import serializers
from rest_framework import generics, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import Role
from apps.core.permissions import RoleAccess
from apps.crm.models import Lead

from . import letterpad, library, pdf, services
from .models import Quotation, QuotationItem, QuotationProfile
from .serializers import QuotationListSerializer, QuotationProfileSerializer, QuotationSerializer

TEAM = (Role.OWNER, Role.MANAGER, Role.STAFF)


def _drf(exc):
    return ValidationError(exc.message_dict if hasattr(exc, "error_dict") else exc.messages)


class QuotationViewSet(viewsets.ModelViewSet):
    permission_classes = [RoleAccess]
    read_roles = TEAM
    write_roles = TEAM
    filterset_fields = ["lead", "status"]
    search_fields = ["number", "customer_name", "customer_phone", "title"]
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]

    def get_queryset(self):
        qs = Quotation.objects.select_related("lead", "revision_of", "created_by")
        return qs.prefetch_related("items")

    def get_serializer_class(self):
        return QuotationListSerializer if self.action == "list" else QuotationSerializer

    def perform_create(self, serializer):
        data = dict(serializer.validated_data)
        items = data.pop("items", [])
        try:
            serializer.instance = services.create_quotation(items=items, user=self.request.user, **data)
        except DjangoValidationError as exc:
            raise _drf(exc)

    def perform_update(self, serializer):
        data = dict(serializer.validated_data)
        items = data.pop("items", None)
        try:
            serializer.instance = services.update_quotation(serializer.instance, items=items, user=self.request.user, **data)
        except DjangoValidationError as exc:
            raise _drf(exc)

    def perform_destroy(self, instance):
        if self.request.user.role == Role.STAFF:
            raise PermissionDenied("Only the owner or a manager can delete quotations.")
        instance.delete()

    def _fresh(self, obj):
        return Response(QuotationSerializer(self.get_queryset().get(pk=obj.pk)).data)

    @action(detail=False)
    def defaults(self, request):
        """A prefilled draft for a new quotation (?lead=<id>)."""
        lead_id = request.query_params.get("lead", "")
        lead = Lead.objects.filter(pk=lead_id).first() if lead_id.isdigit() else None
        data = services.defaults_for(lead)
        return Response({**data, "date": data["date"].isoformat(), "valid_until": data["valid_until"].isoformat()})

    @action(detail=True, methods=["post"])
    def mark(self, request, pk=None):
        quotation = self.get_object()
        try:
            services.mark(quotation, request.data.get("status"), user=request.user)
        except DjangoValidationError as exc:
            raise _drf(exc)
        return self._fresh(quotation)

    @action(detail=True, methods=["post"])
    def duplicate(self, request, pk=None):
        return self._fresh(services.duplicate(self.get_object(), user=request.user))

    @extend_schema(responses={(200, "application/pdf"): OpenApiTypes.BINARY})
    @action(detail=True)
    def pdf(self, request, pk=None):
        quotation = self.get_object()
        data = pdf.render(quotation)
        response = HttpResponse(data, content_type="application/pdf")
        name = quotation.number.replace("/", "-")
        disposition = "attachment" if request.query_params.get("download") else "inline"
        response["Content-Disposition"] = f'{disposition}; filename="Quotation-{name}.pdf"'
        return response


class QuotationProfileView(generics.RetrieveUpdateAPIView):
    permission_classes = [RoleAccess]
    read_roles = TEAM
    write_roles = (Role.OWNER, Role.MANAGER)
    serializer_class = QuotationProfileSerializer
    http_method_names = ["get", "patch", "head", "options"]

    def get_object(self):
        return QuotationProfile.load()


class QuotationOptionsView(APIView):
    """Choices for the editor: units, tax modes, statuses."""

    permission_classes = [RoleAccess]
    read_roles = TEAM

    @extend_schema(responses=inline_serializer("QuotationOptions", {
        "units": serializers.ListField(), "tax_modes": serializers.ListField(), "statuses": serializers.ListField(),
        "rooms": serializers.ListField(child=serializers.CharField()), "items": serializers.DictField(), "payment_presets": serializers.ListField(),
    }))
    def get(self, request):
        return Response(
            {
                "units": QuotationItem.Unit.choices,
                "tax_modes": Quotation.TaxMode.choices,
                "statuses": Quotation.Status.choices,
                **library.as_options(),
            }
        )


class LetterpadView(APIView):
    """Blank National Interior letterpad as a PDF (for printing letters)."""

    permission_classes = [RoleAccess]
    read_roles = TEAM

    @extend_schema(responses={(200, "application/pdf"): OpenApiTypes.BINARY})
    def get(self, request):
        data = letterpad.blank_pdf(pdf.FONTS)
        response = HttpResponse(data, content_type="application/pdf")
        response["Content-Disposition"] = 'inline; filename="National-Interior-Letterpad.pdf"'
        return response
