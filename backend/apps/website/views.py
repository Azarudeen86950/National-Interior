import logging
import re

from django.db.models import Q
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema, inline_serializer
from rest_framework import generics, mixins, status, viewsets
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework import serializers
from rest_framework.views import APIView

from apps.accounts.models import Role
from apps.core.mixins import DeleteFilesMixin, ReorderMixin
from apps.core.permissions import RoleAccess
from apps.crm.services import submit_enquiry

from . import instagram
from . import serializers as s
from .models import (
    LegalPage,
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

    @extend_schema(responses=inline_serializer("Home", {
        "hero_slides": s.HeroSlideSerializer(many=True), "services": s.PublicServiceSerializer(many=True),
        "projects": s.PublicProjectSerializer(many=True), "testimonials": s.PublicTestimonialSerializer(many=True),
        "process": s.PublicProcessStepSerializer(many=True), "materials": s.PublicMaterialSerializer(many=True),
    }))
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


class PublicReelViewSet(PublicMixin, mixins.ListModelMixin, viewsets.GenericViewSet):
    """Reels the site can actually play: synced from Instagram, or hand-added with a reel link."""

    serializer_class = s.PublicReelSerializer
    pagination_class = None

    def get_queryset(self):
        return InstagramReel.objects.filter(is_published=True).filter(
            Q(ig_id__isnull=False) & ~Q(video_url="") | Q(ig_id__isnull=True, url__iregex=instagram.REEL_LINK.pattern)
        )

    def list(self, request, *args, **kwargs):
        try:
            instagram.sync_in_background()
        except Exception:  # noqa: BLE001 — Instagram trouble must never break the page
            logger.exception("Instagram sync check failed")
        return super().list(request, *args, **kwargs)


class EnquiryView(PublicMixin, APIView):
    """Website contact form and enquiry assistant. A new phone number becomes a Lead; a known one updates that customer's lead."""

    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "public_form"

    @extend_schema(request=s.EnquirySerializer, responses={201: inline_serializer("EnquiryReceived", {"ok": serializers.BooleanField(), "reference": serializers.CharField()})})
    def post(self, request):
        serializer = s.EnquirySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = dict(serializer.validated_data)
        if data.pop("website", ""):
            logger.info("Enquiry honeypot triggered from %s", request.META.get("REMOTE_ADDR"))
            return Response({"ok": True}, status=status.HTTP_201_CREATED)
        lead, _created = submit_enquiry(**data)
        return Response({"ok": True, "reference": f"NI-{lead.pk:05d}"}, status=status.HTTP_201_CREATED)


# --- Admin CMS (Owner + Manager) ------------------------------------------------

CONTENT_ROLES = (Role.OWNER, Role.MANAGER)


class CmsMixin:
    permission_classes = [RoleAccess]
    read_roles = CONTENT_ROLES
    write_roles = CONTENT_ROLES
    pagination_class = None
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]  # edits are PATCH; no full-replace PUT


class CmsSettingsView(CmsMixin, generics.RetrieveUpdateAPIView):
    serializer_class = s.CmsSettingsSerializer
    http_method_names = ["get", "patch", "head", "options"]

    def get_object(self):
        return SiteSettings.load()


# Only the actions the admin panel uses: content lists are loaded whole (no single-item GET),
# and gallery images are only ever uploaded or deleted (they arrive nested in their service / project).
CONTENT_ACTIONS = (ReorderMixin, mixins.ListModelMixin, mixins.CreateModelMixin, mixins.UpdateModelMixin, mixins.DestroyModelMixin)
GALLERY_ACTIONS = (mixins.CreateModelMixin, mixins.DestroyModelMixin)


def _cms(model, serializer, *, files=("image",), search=(), filter_fields=(), queryset=None, actions=CONTENT_ACTIONS):
    return type(
        f"Cms{model.__name__}ViewSet",
        (CmsMixin, DeleteFilesMixin, *actions, viewsets.GenericViewSet),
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
CmsServiceImageViewSet = _cms(ServiceImage, s.ServiceImageSerializer, actions=GALLERY_ACTIONS)
CmsProjectViewSet = _cms(
    Project, s.CmsProjectSerializer, files=("cover_image", "before_image", "after_image"), search=("title", "location", "summary"),
    filter_fields=("business_line", "category", "is_published", "is_featured"), queryset=Project.objects.prefetch_related("images"),
)
CmsProjectImageViewSet = _cms(ProjectImage, s.ProjectImageSerializer, actions=GALLERY_ACTIONS)
CmsTestimonialViewSet = _cms(Testimonial, s.CmsTestimonialSerializer, files=("photo",))
CmsFaqViewSet = _cms(Faq, s.CmsFaqSerializer, files=(), filter_fields=("topic",))
CmsProcessViewSet = _cms(ProcessStep, s.CmsProcessStepSerializer, files=())
CmsMaterialViewSet = _cms(MaterialProfile, s.CmsMaterialSerializer, files=())
CmsReelViewSet = _cms(InstagramReel, s.CmsReelSerializer, files=("thumbnail",))


class CmsInstagramView(CmsMixin, APIView):
    """GET connection status · PATCH {"access_token"} connect (checks it, then pulls the reels) · DELETE disconnect."""

    http_method_names = ["get", "patch", "delete", "head", "options"]

    @extend_schema(responses={200: OpenApiTypes.OBJECT})
    def get(self, request):
        return Response(instagram.status())

    @extend_schema(request=inline_serializer("InstagramToken", {"access_token": serializers.CharField()}), responses={200: OpenApiTypes.OBJECT})
    def patch(self, request):
        token = str(request.data.get("access_token", "")).strip()
        if len(token) > 1000 or not re.fullmatch(r"[A-Za-z0-9_\-.|]+", token or "-"):
            return Response({"access_token": ["That doesn't look like an Instagram access token."]}, status=status.HTTP_400_BAD_REQUEST)
        try:
            return Response(instagram.connect(token))
        except instagram.InstagramError as exc:
            return Response({"access_token": [f"Instagram didn't accept this token: {exc}"]}, status=status.HTTP_400_BAD_REQUEST)

    @extend_schema(responses={204: None})
    def delete(self, request):
        instagram.disconnect()
        return Response(status=status.HTTP_204_NO_CONTENT)


class CmsInstagramSyncView(CmsMixin, APIView):
    """POST: pull the latest reels from Instagram now."""

    @extend_schema(request=None, responses={200: OpenApiTypes.OBJECT})
    def post(self, request):
        return Response(instagram.sync(force=True))


def legal_page(slug):
    """The saved page, created from the default text the first time it's asked for."""
    from .legal_defaults import DEFAULTS

    if slug not in DEFAULTS:
        from django.http import Http404

        raise Http404
    page, _ = LegalPage.objects.get_or_create(slug=slug, defaults={**DEFAULTS[slug], "updated_on": timezone.localdate()})
    return page


class PublicLegalView(PublicMixin, APIView):
    @extend_schema(responses=s.LegalPageSerializer)
    def get(self, request, slug):
        return Response(s.LegalPageSerializer(legal_page(slug)).data)


class CmsLegalListView(CmsMixin, APIView):
    @extend_schema(responses=s.LegalPageSerializer(many=True))
    def get(self, request):
        return Response([s.LegalPageSerializer(legal_page(slug)).data for slug in LegalPage.Slug.values])


class CmsLegalView(CmsMixin, APIView):
    """PATCH title / intro / body. Any change moves the "last updated" date to today."""

    http_method_names = ["get", "patch", "head", "options"]

    @extend_schema(responses=s.LegalPageSerializer)
    def get(self, request, slug):
        return Response(s.LegalPageSerializer(legal_page(slug)).data)

    @extend_schema(request=s.LegalPageSerializer, responses=s.LegalPageSerializer)
    def patch(self, request, slug):
        page = legal_page(slug)
        ser = s.LegalPageSerializer(page, data=request.data, partial=True)
        ser.is_valid(raise_exception=True)
        if any(getattr(page, k) != v for k, v in ser.validated_data.items()):
            ser.save(updated_on=timezone.localdate())
        return Response(s.LegalPageSerializer(page).data)


class CmsLegalResetView(CmsMixin, APIView):
    """POST: put the page back to the original text."""

    @extend_schema(request=None, responses=s.LegalPageSerializer)
    def post(self, request, slug):
        from .legal_defaults import DEFAULTS

        page = legal_page(slug)
        for k, v in DEFAULTS[slug].items():
            setattr(page, k, v)
        page.updated_on = timezone.localdate()
        page.save()
        return Response(s.LegalPageSerializer(page).data)
