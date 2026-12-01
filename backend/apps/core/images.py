"""Makes uploaded photos web-ready.

* HEIC/HEIF (iPhone photos) become JPEG, since most browsers can't show HEIC.
* Very large photos are scaled down so their longest side is MAX_SIDE pixels.
* The camera's rotation is applied. Converted photos lose their camera metadata, including GPS location.

Anything already small enough in JPEG/PNG/WebP is stored exactly as uploaded.
"""

from io import BytesIO
from pathlib import Path

import pillow_heif
from django.core.files.base import ContentFile
from PIL import Image, ImageOps

pillow_heif.register_heif_opener()  # lets Pillow (and so Django's image checks) open HEIC/HEIF

MAX_SIDE = 2400
JPEG_QUALITY = 84
HEIF_FORMATS = {"HEIF", "HEIC"}
HEIF_EXTENSIONS = {".heic", ".heif"}


def is_heif_name(name):
    return Path(name or "").suffix.lower() in HEIF_EXTENSIONS


def web_image(upload):
    """Returns `upload` unchanged, or a converted/resized copy (a ContentFile with a matching name)."""
    try:
        upload.seek(0)
        img = Image.open(upload)
        fmt = (img.format or "").upper()
        size = img.size
    except Exception:  # not an image Pillow can read: leave it to the normal validation
        upload.seek(0)
        return upload
    heif = fmt in HEIF_FORMATS
    if not heif and max(size) <= MAX_SIDE:
        upload.seek(0)
        return upload

    img = ImageOps.exif_transpose(img)
    if max(img.size) > MAX_SIDE:
        img.thumbnail((MAX_SIDE, MAX_SIDE), Image.Resampling.LANCZOS)

    out = "JPEG" if heif or fmt not in ("PNG", "WEBP") else fmt
    if out == "JPEG" and img.mode not in ("RGB", "L"):
        img = img.convert("RGB")
    buf = BytesIO()
    if out == "JPEG":
        img.save(buf, "JPEG", quality=JPEG_QUALITY, optimize=True, progressive=True)
    elif out == "WEBP":
        img.save(buf, "WEBP", quality=JPEG_QUALITY, method=4)
    else:
        img.save(buf, "PNG", optimize=True)
    ext = {"JPEG": ".jpg", "WEBP": ".webp", "PNG": ".png"}[out]
    return ContentFile(buf.getvalue(), name=f"{Path(upload.name or 'photo').stem}{ext}")
