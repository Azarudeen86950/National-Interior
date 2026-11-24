import re
import unicodedata

from django.core.exceptions import ValidationError

MAX_IMAGE_MB = 8
_PHONE_RE = re.compile(r"^(?:\+?91)?[6-9]\d{9}$")


def validate_image_size(file):
    if file.size > MAX_IMAGE_MB * 1024 * 1024:
        raise ValidationError(f"Image must be under {MAX_IMAGE_MB} MB.")


def normalize_indian_phone(value: str) -> str:
    """Accepts '98765 43210', '+91-98765-43210', '09876543210' and returns '+919876543210'."""
    digits = re.sub(r"[\s\-()]", "", value or "")
    if digits.startswith("0") and len(digits) == 11:
        digits = digits[1:]
    if not _PHONE_RE.match(digits):
        raise ValidationError("Enter a valid 10-digit Indian mobile number.")
    return "+91" + digits[-10:]


# --- Text formats shared by every form (mirrored in frontend/src/shared/validate.js) ---------

# Punctuation real names and firm names use, besides letters/marks/digits in any script (Tamil included).
_NAME_PUNCT = set(" .'&(),/-")
_GSTIN_RE = re.compile(r"^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$")
_ANY_PHONE_RE = re.compile(r"^\+?[\d\s\-()]{6,20}$")


def validate_name(value: str) -> str:
    """A person's or firm's name: 2+ characters, starts with a letter or digit, has at least one letter."""
    value = " ".join((value or "").split())
    if len(value) < 2:
        raise ValidationError("Enter at least 2 characters.")
    # Category L = letter, M = combining mark (Tamil vowel signs), N = digit.
    allowed = all(unicodedata.category(c)[0] in "LMN" or c in _NAME_PUNCT for c in value)
    if not allowed or unicodedata.category(value[0])[0] not in "LN" or not any(c.isalpha() for c in value):
        raise ValidationError("Use letters, spaces and . ' - & only.")
    return value


def validate_gstin(value: str) -> str:
    """Blank, or a 15-character GSTIN such as 33ABCDE1234F1Z5. Returned upper-cased."""
    value = (value or "").strip().upper()
    if value and not _GSTIN_RE.match(value):
        raise ValidationError("Enter a valid 15-character GSTIN, e.g. 33ABCDE1234F1Z5.")
    return value


def validate_any_phone(value: str) -> str:
    """Blank, or a mobile/landline number with 10–13 digits (spaces, dashes, + and brackets allowed)."""
    value = (value or "").strip()
    if not value:
        return value
    digits = re.sub(r"\D", "", value)
    if not _ANY_PHONE_RE.match(value) or not 10 <= len(digits) <= 13:
        raise ValidationError("Enter a valid phone number with area or country code.")
    return value


def validate_whatsapp(value: str) -> str:
    """Blank, or digits with country code, e.g. 919876543210."""
    value = re.sub(r"[\s\-+]", "", value or "")
    if value and not re.fullmatch(r"\d{11,15}", value):
        raise ValidationError("Enter digits with country code, e.g. 919876543210.")
    return value
