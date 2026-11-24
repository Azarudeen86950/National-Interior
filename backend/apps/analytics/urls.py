from django.urls import path

from . import views

urlpatterns = [
    path("analytics/dashboard/", views.DashboardView.as_view(), name="analytics-dashboard"),
    path("analytics/business/", views.BusinessAnalyticsView.as_view(), name="analytics-business"),
]
