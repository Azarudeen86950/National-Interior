from django.urls import path
from rest_framework.routers import DefaultRouter

from . import views

public = DefaultRouter()
public.include_root_view = False
public.register("website/services", views.PublicServiceViewSet, basename="public-service")
public.register("website/projects", views.PublicProjectViewSet, basename="public-project")
public.register("website/testimonials", views.PublicTestimonialViewSet, basename="public-testimonial")
public.register("website/faqs", views.PublicFaqViewSet, basename="public-faq")
public.register("website/process", views.PublicProcessViewSet, basename="public-process")
public.register("website/materials", views.PublicMaterialViewSet, basename="public-material")
public.register("website/reels", views.PublicReelViewSet, basename="public-reel")

cms = DefaultRouter()
cms.include_root_view = False
cms.register("cms/hero-slides", views.CmsHeroSlideViewSet, basename="cms-hero-slide")
cms.register("cms/services", views.CmsServiceViewSet, basename="cms-service")
cms.register("cms/service-images", views.CmsServiceImageViewSet, basename="cms-service-image")
cms.register("cms/projects", views.CmsProjectViewSet, basename="cms-project")
cms.register("cms/project-images", views.CmsProjectImageViewSet, basename="cms-project-image")
cms.register("cms/testimonials", views.CmsTestimonialViewSet, basename="cms-testimonial")
cms.register("cms/faqs", views.CmsFaqViewSet, basename="cms-faq")
cms.register("cms/process", views.CmsProcessViewSet, basename="cms-process")
cms.register("cms/materials", views.CmsMaterialViewSet, basename="cms-material")
cms.register("cms/reels", views.CmsReelViewSet, basename="cms-reel")

urlpatterns = [
    path("website/settings/", views.PublicSettingsView.as_view(), name="public-settings"),
    path("website/home/", views.HomeView.as_view(), name="public-home"),
    path("website/enquiry/", views.EnquiryView.as_view(), name="public-enquiry"),
    path("cms/settings/", views.CmsSettingsView.as_view(), name="cms-settings"),
    path("website/legal/<slug:slug>/", views.PublicLegalView.as_view(), name="public-legal"),
    path("cms/legal/", views.CmsLegalListView.as_view(), name="cms-legal-list"),
    path("cms/legal/<slug:slug>/", views.CmsLegalView.as_view(), name="cms-legal"),
    path("cms/legal/<slug:slug>/reset/", views.CmsLegalResetView.as_view(), name="cms-legal-reset"),
    path("cms/instagram/", views.CmsInstagramView.as_view(), name="cms-instagram"),
    path("cms/instagram/sync/", views.CmsInstagramSyncView.as_view(), name="cms-instagram-sync"),
    *public.urls,
    *cms.urls,
]
