from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import models as dj_models
from rest_framework import serializers

from .validators import normalize_indian_phone


class RelativeImageField(serializers.ImageField):
    """Returns '/media/...' rather than an absolute URL, so the value works behind any host or proxy."""

    def to_representation(self, value):
        return value.url if value else None


class ImageFieldsMixin:
    """Every model ImageField on the serializer is exposed as a relative URL."""

    serializer_field_mapping = {
        **serializers.ModelSerializer.serializer_field_mapping,
        dj_models.ImageField: RelativeImageField,
    }


class IndianPhoneField(serializers.CharField):
    def to_internal_value(self, data):
        value = super().to_internal_value(data)
        if not value and self.allow_blank:
            return ""
        try:
            return normalize_indian_phone(value)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(exc.messages[0])


def string_list(value):
    """Validator for JSON list-of-text fields (highlights, specs, etc.)."""
    if isinstance(value, str):
        # Accept newline-separated text from multipart forms.
        value = value.splitlines()
    if not isinstance(value, list) or not all(isinstance(v, str) for v in value):
        raise serializers.ValidationError("Must be a list of text items.")
    return [v.strip() for v in value if v.strip()]
