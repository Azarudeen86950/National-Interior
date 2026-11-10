import logging

from rest_framework import generics, mixins, status, viewsets
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from apps.accounts.models import Role
from apps.core.mixins import DeleteFilesMixin, ReorderMixin
from apps.core.permissions import RoleAccess
from apps.crm.services import create_lead

from . import serializers as s
from .models import (
    BlogPost,
    Faq,
    HeroSlide,
    InstagramReel,
    MaterialProfile,
    ProcessStep,
    Project,
    ProjectImage,
    Service,
    ServiceImage,
    SiteSettings,
    Testimonial,
)

logger = logging.getLogger(__name__)


# --- Public ----------------------------------------------------------------------


class PublicMixin:
    authentication_classes: list = []
    permission_classes = [AllowAny]
    pagination_class = None


class PublicSettingsView(PublicMixin, generics.RetrieveAPIView):
    serializer_class = s.PublicSettingsSerializer

    def get_object(self):
        return SiteSettings.load()


class HomeView(PublicMixin, APIView):
    """Everything the home page needs in one request."""

    def get(self, request):
        published = {"is_published": True}
        return Response(
            {
                "hero_slides": s.HeroSlideSerializer(HeroSlide.objects.filter(**published), many=True).data,
                "services": s.PublicServiceSerializer(
                    Service.objects.filter(**published, is_featured=True).prefetch_related("images"), many=True
                ).data,
                "projects": s.PublicProjectSerializer(
                    Project.objects.filter(**published, is_featured=True).select_related("service")[:8], many=True
                ).data,
                "testimonials": s.PublicTestimonialSerializer(
                    Testimonial.objects.filter(**published, is_featured=True), many=True
                ).data,
                "process": s.PublicProcessStepSerializer(ProcessStep.objects.filter(**published), many=True).data,
                "materials": s.PublicMaterialSerializer(MaterialProfile.objects.filter(**published), many=True).data,
                "reels": s.PublicReelSerializer(InstagramReel.objects.filter(**published)[:6], many=True).data,
                "posts": s.PublicPostListSerializer(BlogPost.objects.filter(**published)[:3], many=True).data,
            }
        )


class PublicServiceViewSet(PublicMixin, viewsets.ReadOnlyModelViewSet):
    queryset = Service.objects.filter(is_published=True).prefetch_related("images")
    serializer_class = s.PublicServiceSerializer
    lookup_field = "slug"
    filterset_fields = ["business_line", "category", "is_featured"]


class PublicProjectViewSet(PublicMixin, viewsets.ReadOnlyModelViewSet):
    queryset = Project.objects.filter(is_published=True).select_related("service").prefetch_related("images")
    lookup_field = "slug"
    filterset_fields = ["business_line", "category", "is_featured", "service__slug"]

    def get_serializer_class(self):
        return s.PublicProjectDetailSerializer if self.action == "retrieve" else s.PublicProjectSerializer


class PublicPostViewSet(PublicMixin, viewsets.ReadOnlyModelViewSet):
    queryset = BlogPost.objects.filter(is_published=True)
    lookup_field = "slug"
    filterset_fields = ["category"]

    def get_serializer_class(self):
        return s.PublicPostSerializer if self.action == "retrieve" else s.PublicPostListSerializer


def _public_list(model, serializer, filter_fields=()):
    return type(
        f"Public{model.__name__}ViewSet",
        (PublicMixin, mixins.ListModelMixin, viewsets.GenericViewSet),
        {"queryset": model.objects.filter(is_published=True), "serializer_class": serializer, "filterset_fields": list(filter_fields)},
    )


PublicTestimonialViewSet = _public_list(Testimonial, s.PublicTestimonialSerializer, ["is_featured"])
PublicFaqViewSet = _public_list(Faq, s.PublicFaqSerializer, ["topic"])
PublicProcessViewSet = _public_list(ProcessStep, s.PublicProcessStepSerializer)
PublicMaterialViewSet = _public_list(MaterialProfile, s.PublicMaterialSerializer)
PublicReelViewSet = _public_list(InstagramReel, s.PublicReelSerializer)


class EnquiryView(PublicMixin, APIView):
    """Website contact form and enquiry assistant. Every submission becomes a Lead in the CRM."""

    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "public_form"

    def post(self, request):
        serializer = s.EnquirySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = dict(serializer.validated_data)
        if data.pop("website", ""):
            logger.info("Enquiry honeypot triggered from %s", request.META.get("REMOTE_ADDR"))
            return Response({"ok": True}, status=status.HTTP_201_CREATED)
        lead = create_lead(**data)
        return Response({"ok": True, "reference": f"NI-{lead.pk:05d}"}, status=status.HTTP_201_CREATED)


# --- Admin CMS (Owner + Manager) ------------------------------------------------

CONTENT_ROLES = (Role.OWNER, Role.MANAGER)


class CmsMixin:
    permission_classes = [RoleAccess]
    read_roles = CONTENT_ROLES
    write_roles = CONTENT_ROLES
    pagination_class = None


class CmsSettingsView(CmsMixin, generics.RetrieveUpdateAPIView):
    serializer_class = s.CmsSettingsSerializer
    http_method_names = ["get", "patch", "head", "options"]

    def get_object(self):
        return SiteSettings.load()


def _cms(model, serializer, *, files=("image",), search=(), filter_fields=(), queryset=None):
    return type(
        f"Cms{model.__name__}ViewSet",
        (CmsMixin, ReorderMixin, DeleteFilesMixin, viewsets.ModelViewSet),
        {
            "queryset": queryset if queryset is not None else model.objects.all(),
            "serializer_class": serializer,
            "file_fields": files,
            "search_fields": list(search),
            "filterset_fields": list(filter_fields),
        },
    )


CmsHeroSlideViewSet = _cms(HeroSlide, s.HeroSlideSerializer)
CmsServiceViewSet = _cms(
    Service, s.CmsServiceSerializer, files=("cover_image",), search=("title", "short_description"),
    filter_fields=("business_line", "category", "is_published"), queryset=Service.objects.prefetch_related("images"),
)
CmsServiceImageViewSet = _cms(ServiceImage, s.ServiceImageSerializer, filter_fields=("service",))
CmsProjectViewSet = _cms(
    Project, s.CmsProjectSerializer, files=("cover_image", "before_image", "after_image"), search=("title", "location", "summary"),
    filter_fields=("business_line", "category", "is_published", "is_featured"), queryset=Project.objects.prefetch_related("images"),
)
CmsProjectImageViewSet = _cms(ProjectImage, s.ProjectImageSerializer, filter_fields=("project",))
CmsTestimonialViewSet = _cms(Testimonial, s.CmsTestimonialSerializer, files=("photo",))
CmsFaqViewSet = _cms(Faq, s.CmsFaqSerializer, files=(), filter_fields=("topic",))
CmsProcessViewSet = _cms(ProcessStep, s.CmsProcessStepSerializer, files=())
CmsMaterialViewSet = _cms(MaterialProfile, s.CmsMaterialSerializer, files=())
CmsPostViewSet = _cms(BlogPost, s.CmsPostSerializer, files=("cover_image",), search=("title", "excerpt"))
CmsReelViewSet = _cms(InstagramReel, s.CmsReelSerializer, files=("thumbnail",))
