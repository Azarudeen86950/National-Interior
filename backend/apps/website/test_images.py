"""Uploaded photos are made web-ready: HEIC becomes JPEG, huge photos are scaled down, small ones are untouched."""

import io

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from PIL import Image
from rest_framework.test import APIClient

from apps.core.images import MAX_SIDE
from apps.website.models import Project, ProjectImage


def photo(fmt, size=(120, 90), name=None, color="teal"):
    buf = io.BytesIO()
    Image.new("RGB", size, color).save(buf, fmt)
    ext = {"HEIF": "heic", "JPEG": "jpg", "PNG": "png"}[fmt]
    ctype = {"HEIF": "image/heic", "JPEG": "image/jpeg", "PNG": "image/png"}[fmt]
    return SimpleUploadedFile(name or f"IMG_0042.{ext}", buf.getvalue(), content_type=ctype)


def stored(field):
    field.open("rb")
    try:
        img = Image.open(field)
        return img.format, img.size
    finally:
        field.close()


@pytest.fixture
def owner(db, settings, tmp_path):
    from apps.accounts.models import Role, User

    settings.MEDIA_ROOT = tmp_path
    User.objects.create_user(email="o@test.in", password="Owner-pass-123", full_name="Owner", role=Role.OWNER)
    c = APIClient()
    c.credentials(HTTP_AUTHORIZATION="Bearer " + c.post("/api/v1/auth/login/", {"email": "o@test.in", "password": "Owner-pass-123"}, format="json").data["access"])
    return c


@pytest.fixture
def project(db):
    return Project.objects.create(title="Pooja Unit", category="POOJA", summary="A pooja unit.")


def test_heic_cover_is_saved_as_jpeg(owner, project):
    res = owner.patch(f"/api/v1/cms/projects/{project.pk}/", {"cover_image": photo("HEIF")}, format="multipart")
    assert res.status_code == 200, res.data
    project.refresh_from_db()
    assert project.cover_image.name.endswith("IMG_0042.jpg")
    assert stored(project.cover_image) == ("JPEG", (120, 90))
    assert res.data["cover_image"].endswith(".jpg")


def test_heic_gallery_photo_is_saved_as_jpeg(owner, project):
    res = owner.post("/api/v1/cms/project-images/", {"project": project.pk, "image": photo("HEIF", name="kitchen.HEIC")}, format="multipart")
    assert res.status_code == 201, res.data
    img = ProjectImage.objects.get()
    assert img.image.name.endswith("kitchen.jpg") and stored(img.image)[0] == "JPEG"


def test_huge_photo_is_scaled_down_and_small_one_kept(owner, project):
    owner.patch(f"/api/v1/cms/projects/{project.pk}/", {"cover_image": photo("JPEG", size=(4032, 3024))}, format="multipart")
    project.refresh_from_db()
    assert stored(project.cover_image) == ("JPEG", (MAX_SIDE, MAX_SIDE * 3024 // 4032))

    small = photo("PNG", size=(300, 200))
    original = small.read()
    small.seek(0)
    owner.patch(f"/api/v1/cms/projects/{project.pk}/", {"before_image": small}, format="multipart")
    project.refresh_from_db()
    project.before_image.open("rb")
    assert project.before_image.read() == original  # untouched, byte for byte
    project.before_image.close()


def test_non_image_is_still_refused(owner, project):
    junk = SimpleUploadedFile("notes.heic", b"not really a photo", content_type="image/heic")
    res = owner.patch(f"/api/v1/cms/projects/{project.pk}/", {"cover_image": junk}, format="multipart")
    assert res.status_code == 400 and "cover_image" in res.data


def test_heic_bill_is_saved_as_jpeg(owner):
    res = owner.post(
        "/api/v1/expenses/",
        {"category": "MATERIAL", "description": "Boards", "amount": "1000", "gst_amount": "0", "mode": "UPI", "bill": photo("HEIF", name="bill.heic")},
        format="multipart",
    )
    assert res.status_code == 201, res.data
    assert res.data["bill"].endswith("bill.jpg")
