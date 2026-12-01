from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers

from .images import web_image
from .validators import normalize_indian_phone, validate_name


class RelativeImageField(serializers.ImageField):
    """Returns '/media/...' rather than an absolute URL, so the value works behind any host or proxy.

    Uploads are made web-ready on the way in: HEIC (iPhone) photos become JPEG and huge photos are scaled down.
    """

    def to_internal_value(self, data):
        return web_image(super().to_internal_value(data))

    def to_representation(self, value):
        return value.url if value else None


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


class NameField(serializers.CharField):
    """Trims and checks a person's or firm's name."""

    def to_internal_value(self, data):
        value = super().to_internal_value(data)
        try:
            return validate_name(value)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(exc.messages[0])


def drf(validator):
    """Wraps a Django-style validator that returns the cleaned value, for use in validate_<field>."""

    def run(value):
        try:
            return validator(value)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(exc.messages[0])

    return run
