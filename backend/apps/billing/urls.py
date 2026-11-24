from django.urls import path
from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.include_root_view = False
router.register("invoices", views.InvoiceViewSet, basename="invoice")
router.register("receipts", views.ReceiptViewSet, basename="receipt")
router.register("expenses", views.ExpenseViewSet, basename="expense")
router.register("clients", views.ClientViewSet, basename="client")

urlpatterns = [
    path("billing/ledger/", views.LedgerView.as_view(), name="billing-ledger"),
    path("billing/reports/", views.ReportsView.as_view(), name="billing-reports"),
    path("billing/reports/analytics/", views.FinanceAnalyticsView.as_view(), name="billing-analytics"),
    path("billing/options/", views.BillingOptionsView.as_view(), name="billing-options"),
    *router.urls,
]
