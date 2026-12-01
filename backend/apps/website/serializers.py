import json
import re

from django.db import models as dj_models
from rest_framework import serializers

from django.utils import timezone

from apps.core.fields import IndianPhoneField, NameField, RelativeImageField, drf, string_list
from apps.core.validators import validate_any_phone, validate_gstin, validate_whatsapp
from apps.crm.models import Lead

from .instagram import embed_url, fill_from_link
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


class PublicProjectSerializer(ContentSerializer):
    business_line_label = serializers.CharField(source="get_business_line_display", read_only=True)
    category_label = serializers.CharField(source="get_category_display", read_only=True)
    service_slug = serializers.CharField(source="service.slug", read_only=True, default=None)

    class Meta:
        model = Project
        fields = [
            "id", "slug", "title", "category", "category_label", "business_line", "business_line_label",
            "service_slug", "location", "property_type", "summary", "cover_image", "art", "art_options",
            "completed_on", "is_featured",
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


class PublicReelSerializer(ContentSerializer):
    embed_url = serializers.SerializerMethodField()

    class Meta:
        model = InstagramReel
        fields = ["id", "title", "caption", "url", "embed_url", "video_url", "thumbnail", "art", "art_options", "posted_at"]

    def get_embed_url(self, obj):
        return embed_url(obj.url)


# --- Enquiry form ------------------------------------------------------------


class EnquirySerializer(serializers.Serializer):
    name = NameField(max_length=120)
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
    owner_name = NameField(max_length=120)

    class Meta:
        model = SiteSettings
        exclude = ["id", "created_at"]
        read_only_fields = ["updated_at"]

    validate_gstin = staticmethod(drf(validate_gstin))
    validate_phone = staticmethod(drf(validate_any_phone))
    validate_phone_2 = staticmethod(drf(validate_any_phone))
    validate_whatsapp = staticmethod(drf(validate_whatsapp))

    def validate_year_established(self, value):
        if value is not None and not 1950 <= value <= timezone.now().year:
            raise serializers.ValidationError(f"Enter a year between 1950 and {timezone.now().year}.")
        return value

    def validate_promises(self, value):
        lines = [str(x).strip() for x in (value or []) if str(x).strip()]
        if len(lines) > 3:
            raise serializers.ValidationError("Add up to 3 points.")
        for line in lines:
            title, sep, desc = line.partition(":")
            if not sep or not title.strip() or not desc.strip():
                raise serializers.ValidationError(f"Write each point as “Title: description” — check “{line[:40]}”.")
            if len(line) > 240:
                raise serializers.ValidationError("Keep each point under 240 characters.")
        return lines

    def validate_instagram_handle(self, value):
        value = value.strip()
        if value and not re.fullmatch(r"@?[A-Za-z0-9._]{1,30}", value):
            raise serializers.ValidationError("Use letters, numbers, dots and underscores, e.g. @national_interior_.")
        return value


class CmsServiceSerializer(ContentSerializer):
    list_fields = ("highlights", "options", "features", "specs")
    images = ServiceImageSerializer(many=True, read_only=True)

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
    client_name = NameField(max_length=120)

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


class CmsReelSerializer(ContentSerializer):
    """Hand-added reels need only their link: the cover and caption are fetched from Instagram, and an
    untitled reel is named after its caption."""

    synced = serializers.SerializerMethodField()
    title = serializers.CharField(max_length=80, required=False, allow_blank=True)

    class Meta:
        model = InstagramReel
        fields = "__all__"
        read_only_fields = ["ig_id", "video_url", "caption", "posted_at", "created_at", "updated_at"]

    def create(self, validated_data):
        reel = super().create(validated_data)
        fill_from_link(reel)
        return reel

    def update(self, instance, validated_data):
        old_url = instance.url
        reel = super().update(instance, validated_data)
        if not reel.ig_id and (reel.url != old_url or not reel.title.strip()):
            fill_from_link(reel)
        return reel

    def get_synced(self, obj):
        return obj.ig_id is not None

    def validate_url(self, value):
        value = value.strip()
        if value and not embed_url(value):
            raise serializers.ValidationError("Use the link of a single reel, e.g. https://www.instagram.com/reel/ABC123/ (not your profile link).")
        return value

    def validate(self, attrs):
        synced = self.instance is not None and self.instance.ig_id is not None
        if synced:
            attrs.pop("url", None)  # synced reels always link to their Instagram post
        elif not (attrs.get("url") if "url" in attrs else getattr(self.instance, "url", "")):
            raise serializers.ValidationError({"url": "Paste the reel's link from Instagram."})
        return attrs


class LegalPageSerializer(serializers.ModelSerializer):
    name = serializers.CharField(source="get_slug_display", read_only=True)

    class Meta:
        model = LegalPage
        fields = ["slug", "name", "title", "intro", "body", "updated_on"]
        read_only_fields = ["slug", "updated_on"]
        extra_kwargs = {"body": {"max_length": 30000}}

    def validate_title(self, value):
        value = value.strip()
        if not value.replace("*", "").strip():
            raise serializers.ValidationError("Give the page a title.")
        return value

    def validate_body(self, value):
        value = value.replace("\r\n", "\n").strip()
        if len(value) < 50:
            raise serializers.ValidationError("The page needs some text — at least a few sentences.")
        return value

    def validate_intro(self, value):
        return value.strip()
