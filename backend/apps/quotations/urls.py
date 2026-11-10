from django.urls import path
from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.include_root_view = False
router.register("quotations", views.QuotationViewSet, basename="quotation")

urlpatterns = [
    path("quotation-settings/", views.QuotationProfileView.as_view(), name="quotation-settings"),
    path("letterpad/", views.LetterpadView.as_view(), name="letterpad"),
    path("quotation-options/", views.QuotationOptionsView.as_view(), name="quotation-options"),
    *router.urls,
]
