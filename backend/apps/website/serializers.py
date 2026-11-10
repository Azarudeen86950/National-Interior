import json

from django.db import models as dj_models
from rest_framework import serializers

from apps.core.fields import IndianPhoneField, RelativeImageField, string_list
from apps.crm.models import Lead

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


class FlexibleJSONField(serializers.JSONField):
    """Accepts real JSON (application/json bodies) or a JSON string (multipart forms with file uploads)."""

    def to_internal_value(self, data):
        if isinstance(data, str):
            try:
                data = json.loads(data) if data.strip() else None
            except ValueError:
                self.fail("invalid")
        return super().to_internal_value(data)


class ContentSerializer(serializers.ModelSerializer):
    """Base for every website serializer: relative image URLs, JSON from forms, and `clear_<image>` support."""

    serializer_field_mapping = {
        **serializers.ModelSerializer.serializer_field_mapping,
        dj_models.ImageField: RelativeImageField,
        dj_models.JSONField: FlexibleJSONField,
    }
    list_fields: tuple[str, ...] = ()

    def validate(self, attrs):
        attrs = super().validate(attrs)
        for name in self.list_fields:
            if name in attrs:
                attrs[name] = string_list(attrs[name] or [])
        initial = getattr(self, "initial_data", None) or {}
        for name, field in self.fields.items():
            if isinstance(field, RelativeImageField) and str(initial.get(f"clear_{name}", "")).lower() in ("1", "true"):
                attrs[name] = None
        return attrs


# --- Shared nested ----------------------------------------------------------


class ServiceImageSerializer(ContentSerializer):
    class Meta:
        model = ServiceImage
        fields = ["id", "service", "image", "caption", "order"]


class ProjectImageSerializer(ContentSerializer):
    class Meta:
        model = ProjectImage
        fields = ["id", "project", "image", "caption", "order"]


# --- Public (read-only) ------------------------------------------------------


class PublicSettingsSerializer(ContentSerializer):
    class Meta:
        model = SiteSettings
        exclude = ["id", "created_at", "updated_at", "legal_name"]


class HeroSlideSerializer(ContentSerializer):
    class Meta:
        model = HeroSlide
        fields = ["id", "caption", "image", "art", "art_options", "order", "is_published"]


class PublicServiceSerializer(ContentSerializer):
    business_line_label = serializers.CharField(source="get_business_line_display", read_only=True)
    category_label = serializers.CharField(source="get_category_display", read_only=True)
    images = ServiceImageSerializer(many=True, read_only=True)

    class Meta:
        model = Service
        fields = [
            "id", "slug", "title", "business_line", "business_line_label", "category", "category_label",
            "short_description", "description", "highlights", "options", "features", "specs",
            "cover_image", "art", "images", "is_featured", "seo_title", "seo_description",
        ]


class PublicServiceMiniSerializer(ContentSerializer):
    class Meta:
        model = Service
        fields = ["slug", "title", "business_line", "category"]


class PublicProjectSerializer(ContentSerializer):
    business_line_label = serializers.CharField(source="get_business_line_display", read_only=True)
    category_label = serializers.CharField(source="get_category_display", read_only=True)
    service_slug = serializers.CharField(source="service.slug", read_only=True, default=None)

    class Meta:
        model = Project
        fields = [
            "id", "slug", "title", "category", "category_label", "business_line", "business_line_label",
            "service_slug", "location", "property_type", "summary", "cover_image", "art", "art_options",
            "completed_on", "is_featured", "is_sample",
        ]


class PublicProjectDetailSerializer(PublicProjectSerializer):
    images = ProjectImageSerializer(many=True, read_only=True)

    class Meta(PublicProjectSerializer.Meta):
        fields = PublicProjectSerializer.Meta.fields + [
            "brief", "solution", "highlights", "before_image", "after_image", "images", "seo_title", "seo_description",
        ]


class PublicTestimonialSerializer(ContentSerializer):
    class Meta:
        model = Testimonial
        fields = ["id", "client_name", "location", "service_label", "quote", "rating", "photo", "is_featured"]


class PublicFaqSerializer(ContentSerializer):
    class Meta:
        model = Faq
        fields = ["id", "question", "answer", "topic"]


class PublicProcessStepSerializer(ContentSerializer):
    class Meta:
        model = ProcessStep
        fields = ["id", "title", "description", "tip"]


class PublicMaterialSerializer(ContentSerializer):
    class Meta:
        model = MaterialProfile
        fields = ["id", "name", "tagline", "is_ours", "rows", "advantages", "limitations"]


class PublicPostListSerializer(ContentSerializer):
    class Meta:
        model = BlogPost
        fields = ["id", "slug", "title", "category", "excerpt", "cover_image", "art", "art_options", "author_name", "published_on", "read_minutes"]


class PublicPostSerializer(PublicPostListSerializer):
    class Meta(PublicPostListSerializer.Meta):
        fields = PublicPostListSerializer.Meta.fields + ["body", "seo_title", "seo_description"]


class PublicReelSerializer(ContentSerializer):
    class Meta:
        model = InstagramReel
        fields = ["id", "title", "url", "thumbnail", "art", "art_options"]


# --- Enquiry form ------------------------------------------------------------


class EnquirySerializer(serializers.Serializer):
    name = serializers.CharField(max_length=120)
    phone = IndianPhoneField(max_length=20)
    email = serializers.EmailField(required=False, allow_blank=True, default="")
    location = serializers.CharField(max_length=160, required=False, allow_blank=True, default="")
    service = serializers.SlugRelatedField(
        slug_field="slug", queryset=Service.objects.filter(is_published=True), required=False, allow_null=True, default=None
    )
    service_label = serializers.CharField(max_length=160, required=False, allow_blank=True, default="")
    business_line = serializers.ChoiceField(choices=Lead._meta.get_field("business_line").choices, required=False, allow_blank=True, default="")
    property_type = serializers.ChoiceField(choices=Lead.PropertyType.choices, required=False, allow_blank=True, default="")
    budget = serializers.CharField(max_length=60, required=False, allow_blank=True, default="")
    timeline = serializers.CharField(max_length=60, required=False, allow_blank=True, default="")
    message = serializers.CharField(max_length=3000, required=False, allow_blank=True, default="")
    source = serializers.ChoiceField(choices=[Lead.Source.WEBSITE, Lead.Source.ASSISTANT], default=Lead.Source.WEBSITE)
    source_page = serializers.CharField(max_length=200, required=False, allow_blank=True, default="")
    # Honeypot: hidden on the real form, so only bots fill it in.
    website = serializers.CharField(required=False, allow_blank=True, default="")

    def validate(self, attrs):
        service = attrs.get("service")
        if service:
            attrs["service_label"] = attrs["service_label"] or service.title
            if not attrs["business_line"]:
                attrs["business_line"] = service.business_line
        return attrs


# --- Admin CMS -------------------------------------------------------------------


class CmsSettingsSerializer(ContentSerializer):
    class Meta:
        model = SiteSettings
        exclude = ["id", "created_at"]
        read_only_fields = ["updated_at"]


class CmsServiceSerializer(ContentSerializer):
    list_fields = ("highlights", "options", "features", "specs")
    images = ServiceImageSerializer(many=True, read_only=True)
    project_count = serializers.IntegerField(source="projects.count", read_only=True)

    class Meta:
        model = Service
        fields = "__all__"
        read_only_fields = ["created_at", "updated_at"]
        extra_kwargs = {"slug": {"required": False}}


class CmsProjectSerializer(ContentSerializer):
    list_fields = ("highlights",)
    images = ProjectImageSerializer(many=True, read_only=True)
    category_label = serializers.CharField(source="get_category_display", read_only=True)

    class Meta:
        model = Project
        fields = "__all__"
        read_only_fields = ["created_at", "updated_at"]
        extra_kwargs = {"slug": {"required": False}}


class CmsTestimonialSerializer(ContentSerializer):
    class Meta:
        model = Testimonial
        fields = "__all__"


class CmsFaqSerializer(ContentSerializer):
    class Meta:
        model = Faq
        fields = "__all__"


class CmsProcessStepSerializer(ContentSerializer):
    class Meta:
        model = ProcessStep
        fields = "__all__"


class CmsMaterialSerializer(ContentSerializer):
    list_fields = ("advantages", "limitations")

    class Meta:
        model = MaterialProfile
        fields = "__all__"

    def validate_rows(self, value):
        if not isinstance(value, list):
            raise serializers.ValidationError("Rows must be a list.")
        clean = []
        for row in value:
            if not isinstance(row, dict) or not str(row.get("label", "")).strip():
                continue
            score = int(row.get("score") or 0)
            clean.append({"label": str(row["label"]).strip(), "score": max(0, min(5, score)), "text": str(row.get("text", "")).strip()})
        return clean


class CmsPostSerializer(ContentSerializer):
    class Meta:
        model = BlogPost
        fields = "__all__"
        extra_kwargs = {"slug": {"required": False}}


class CmsReelSerializer(ContentSerializer):
    class Meta:
        model = InstagramReel
        fields = "__all__"
