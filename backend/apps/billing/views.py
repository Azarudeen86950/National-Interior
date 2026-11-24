from django.core.exceptions import ValidationError as DjangoValidationError
from django.db.models import F, Q
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import mixins, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import Role
from apps.analytics.views import PERIODS, _month_starts
from apps.core.pagination import StandardPagination
from apps.core.permissions import RoleAccess
from apps.crm.models import Lead
from apps.quotations import pdf
from apps.quotations.models import Quotation

from . import reports, services
from .models import Expense, Invoice, PaymentMode, Receipt
from .serializers import ClientSerializer, ExpenseSerializer, InvoiceListSerializer, InvoiceSerializer, ReceiptSerializer

ACCOUNTS = (Role.OWNER, Role.MANAGER)
TEAM = (Role.OWNER, Role.MANAGER, Role.STAFF)


def _drf(exc):
    return ValidationError(exc.message_dict if hasattr(exc, "error_dict") else exc.messages)


def _pdf_response(data, filename, request):
    response = HttpResponse(data, content_type="application/pdf")
    disposition = "attachment" if request.query_params.get("download") else "inline"
    response["Content-Disposition"] = f'{disposition}; filename="{filename}"'
    return response


def _date_filter(qs, params, field="date"):
    if params.get("from"):
        qs = qs.filter(**{f"{field}__gte": params["from"]})
    if params.get("to"):
        qs = qs.filter(**{f"{field}__lte": params["to"]})
    return qs


class AccountsMixin:
    permission_classes = [RoleAccess]
    read_roles = ACCOUNTS
    write_roles = ACCOUNTS
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]


class InvoiceViewSet(AccountsMixin, viewsets.ModelViewSet):
    filterset_fields = ["lead", "status", "quotation"]
    search_fields = ["number", "customer_name", "customer_phone", "title"]

    def get_queryset(self):
        qs = Invoice.objects.select_related("lead", "quotation", "created_by")
        if self.action != "list":
            qs = qs.prefetch_related("items", "receipts")
        qs = _date_filter(qs, self.request.query_params)
        pay = self.request.query_params.get("payment")
        today = timezone.localdate()
        issued_unpaid = Q(status=Invoice.Status.ISSUED, amount_paid__lt=F("total"))
        if pay == "UNPAID":
            qs = qs.filter(issued_unpaid, amount_paid=0).exclude(due_date__lt=today)
        elif pay == "PARTLY_PAID":
            qs = qs.filter(issued_unpaid, amount_paid__gt=0).exclude(due_date__lt=today)
        elif pay == "OVERDUE":
            qs = qs.filter(issued_unpaid, due_date__lt=today)
        elif pay == "DUE":  # anything still to collect
            qs = qs.filter(issued_unpaid)
        elif pay == "PAID":
            qs = qs.filter(status=Invoice.Status.ISSUED, amount_paid__gte=F("total"))
        elif pay in ("DRAFT", "CANCELLED"):
            qs = qs.filter(status=pay)
        return qs

    def get_serializer_class(self):
        return InvoiceListSerializer if self.action == "list" else InvoiceSerializer

    def _fresh(self, obj, status=200):
        return Response(InvoiceSerializer(Invoice.objects.prefetch_related("items", "receipts").get(pk=obj.pk)).data, status=status)

    def create(self, request, *args, **kwargs):
        ser = InvoiceSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        data = dict(ser.validated_data)
        try:
            obj = services.create_invoice(items=data.pop("items"), user=request.user, **data)
        except DjangoValidationError as exc:
            raise _drf(exc)
        return self._fresh(obj, 201)

    def partial_update(self, request, *args, **kwargs):
        invoice = self.get_object()
        ser = InvoiceSerializer(invoice, data=request.data, partial=True)
        ser.is_valid(raise_exception=True)
        data = dict(ser.validated_data)
        try:
            services.update_invoice(invoice, items=data.pop("items", None), user=request.user, **data)
        except DjangoValidationError as exc:
            raise _drf(exc)
        return self._fresh(invoice)

    def perform_destroy(self, instance):
        if instance.status != Invoice.Status.DRAFT:
            raise ValidationError({"status": "Issued invoices can't be deleted — cancel them instead, so the numbering stays complete."})
        instance.delete()

    @extend_schema(parameters=[OpenApiParameter("lead", int), OpenApiParameter("quotation", int)], responses={200: OpenApiTypes.OBJECT})
    @action(detail=False)
    def defaults(self, request):
        """A prefilled draft (?quotation=<id> copies its items; ?lead=<id> copies the customer)."""
        p = request.query_params
        quotation = Quotation.objects.filter(pk=p.get("quotation")).prefetch_related("items").first() if str(p.get("quotation", "")).isdigit() else None
        lead = Lead.objects.filter(pk=p.get("lead")).first() if str(p.get("lead", "")).isdigit() else None
        data = services.invoice_defaults(lead=lead, quotation=quotation)
        return Response({**data, "date": data["date"].isoformat(), "due_date": data["due_date"].isoformat()})

    @action(detail=True, methods=["post"])
    def issue(self, request, pk=None):
        try:
            return self._fresh(services.issue(self.get_object(), user=request.user))
        except DjangoValidationError as exc:
            raise _drf(exc)

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        try:
            return self._fresh(services.cancel(self.get_object(), request.data.get("reason", ""), user=request.user))
        except DjangoValidationError as exc:
            raise _drf(exc)

    @action(detail=True, methods=["post"])
    def duplicate(self, request, pk=None):
        return self._fresh(services.duplicate(self.get_object(), user=request.user), 201)

    @extend_schema(responses={(200, "application/pdf"): OpenApiTypes.BINARY})
    @action(detail=True)
    def pdf(self, request, pk=None):
        invoice = self.get_object()
        return _pdf_response(pdf.render(invoice, kind="invoice"), f"Invoice-{(invoice.number or 'draft').replace('/', '-')}.pdf", request)


class ReceiptViewSet(AccountsMixin, viewsets.ModelViewSet):
    serializer_class = ReceiptSerializer
    filterset_fields = ["lead", "invoice", "mode"]
    search_fields = ["number", "customer_name", "reference", "invoice__number"]

    def get_queryset(self):
        return _date_filter(Receipt.objects.select_related("invoice", "lead"), self.request.query_params)

    def perform_create(self, serializer):
        try:
            serializer.instance = services.create_receipt(user=self.request.user, **serializer.validated_data)
        except DjangoValidationError as exc:
            raise _drf(exc)

    def perform_update(self, serializer):
        try:
            serializer.instance = services.update_receipt(serializer.instance, user=self.request.user, **serializer.validated_data)
        except DjangoValidationError as exc:
            raise _drf(exc)

    def perform_destroy(self, instance):
        services.delete_receipt(instance)

    @extend_schema(responses={(200, "application/pdf"): OpenApiTypes.BINARY})
    @action(detail=True)
    def pdf(self, request, pk=None):
        r = self.get_object()
        return _pdf_response(pdf.render_receipt(r), f"Receipt-{r.number.replace('/', '-')}.pdf", request)


class ExpenseViewSet(AccountsMixin, viewsets.ModelViewSet):
    serializer_class = ExpenseSerializer
    filterset_fields = ["category", "mode", "lead"]
    search_fields = ["description", "vendor", "reference", "notes"]

    def get_queryset(self):
        return _date_filter(Expense.objects.select_related("lead"), self.request.query_params)

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)

    def perform_update(self, serializer):
        old = serializer.instance.bill.name if serializer.instance.bill else ""
        obj = serializer.save()
        if old and (not obj.bill or obj.bill.name != old):
            obj.bill.storage.delete(old)

    def perform_destroy(self, instance):
        if instance.bill:
            instance.bill.delete(save=False)
        instance.delete()


class ClientViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    """Won or invoiced leads, with what each was billed, paid and still owes (?due=1 → only those who owe)."""

    permission_classes = [RoleAccess]
    read_roles = TEAM
    serializer_class = ClientSerializer
    search_fields = ["name", "phone", "email", "location"]

    def get_queryset(self):
        qs = reports.clients_queryset().order_by("-status_changed_at", "-id")
        if self.request.query_params.get("due"):
            qs = qs.filter(invoices__status=Invoice.Status.ISSUED, invoices__amount_paid__lt=F("invoices__total")).distinct()
        return qs

    def list(self, request, *args, **kwargs):
        qs = self.filter_queryset(self.get_queryset())
        page = self.paginate_queryset(qs)
        rows = page if page is not None else list(qs)
        totals = reports.client_totals([r.pk for r in rows])
        data = ClientSerializer(rows, many=True, context={"totals": totals}).data
        return self.get_paginated_response(data) if page is not None else Response(data)


def _paginate(request, view, rows):
    paginator = StandardPagination()
    paginator.page_size = 50
    page = paginator.paginate_queryset(rows, request, view=view)
    return paginator, page


class LedgerView(APIView):
    """Cash book (receipts in, expenses out) or, with ?lead=<id>, that client's statement. ?from=&to= (default: this FY)."""

    permission_classes = [RoleAccess]
    read_roles = ACCOUNTS

    @extend_schema(parameters=[OpenApiParameter("from", str), OpenApiParameter("to", str), OpenApiParameter("lead", int)], responses={200: OpenApiTypes.OBJECT})
    def get(self, request):
        start, end = reports.period(request.query_params)
        lead_id = request.query_params.get("lead", "")
        if lead_id:
            if not lead_id.isdigit():
                raise ValidationError({"lead": "Pick a client."})
            data = reports.client_statement(get_object_or_404(Lead, pk=lead_id), start, end)
        else:
            data = reports.cash_book(start, end)
        paginator, page = _paginate(request, self, data.pop("rows"))
        return Response({**data, "from": start, "to": end, "count": paginator.page.paginator.count, "page": paginator.page.number,
                         "pages": paginator.page.paginator.num_pages, "results": page})


class ReportsView(APIView):
    permission_classes = [RoleAccess]
    read_roles = ACCOUNTS

    @extend_schema(parameters=[OpenApiParameter("from", str), OpenApiParameter("to", str)], responses={200: OpenApiTypes.OBJECT})
    def get(self, request):
        start, end = reports.period(request.query_params)
        return Response(reports.summary(start, end))


class FinanceAnalyticsView(APIView):
    """Money charts for Business analytics (?months=3|6|12|24)."""

    permission_classes = [RoleAccess]
    read_roles = ACCOUNTS

    @extend_schema(parameters=[OpenApiParameter("months", int, enum=PERIODS)], responses={200: OpenApiTypes.OBJECT})
    def get(self, request):
        m = request.query_params.get("months", "12")
        months = int(m) if m.isdigit() and int(m) in PERIODS else 12
        return Response(reports.analytics(_month_starts(months)))


class BillingOptionsView(APIView):
    permission_classes = [RoleAccess]
    read_roles = ACCOUNTS

    @extend_schema(responses={200: OpenApiTypes.OBJECT})
    def get(self, request):
        return Response({
            "payment_modes": PaymentMode.choices,
            "expense_categories": Expense.Category.choices,
            "invoice_statuses": Invoice.Payment.choices,
        })
