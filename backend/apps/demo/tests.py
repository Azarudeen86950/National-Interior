import pytest
from django.core.management import call_command
from rest_framework.test import APIClient

from apps.accounts.models import Role, User
from apps.crm.models import FollowUp, Lead
from apps.demo import services
from apps.demo.models import DemoChange, DemoObject
from apps.website.models import BlogPost, Project, ProjectImage, Service, ServiceImage, SiteSettings, Testimonial


@pytest.fixture
def seeded(db, settings, tmp_path, monkeypatch):
    settings.MEDIA_ROOT = tmp_path  # keep test uploads out of the real media folder
    call_command("seed_national", owner_email="owner@test.in", owner_password="Owner-pass-123", verbosity=0)
    # Small images keep the test fast; the real command renders full-size photos.
    real_photo = services.photo
    monkeypatch.setattr(services, "photo", lambda scene, name, seed, size=None, **kw: real_photo(scene, name, seed, size=(160, 100), **kw))


def snapshot():
    site = SiteSettings.load()
    return {
        "services": Service.objects.count(),
        "projects": Project.objects.count(),
        "posts": BlogPost.objects.count(),
        "leads": Lead.objects.count(),
        "users": User.objects.count(),
        "reviews": Testimonial.objects.count(),
        "phone": site.phone,
        "stat_projects": site.stat_projects,
        "cover": Service.objects.order_by("pk").first().cover_image.name,
    }


@pytest.mark.django_db
def test_load_fills_everything_and_delete_restores_exactly(seeded):
    before = snapshot()
    result = services.load_demo()
    assert result["loaded"]

    # Content got photos and extra rows
    assert all(s.cover_image for s in Service.objects.all())
    assert ServiceImage.objects.count() == Service.objects.count() * 3
    assert Project.objects.count() == before["projects"] + 6
    assert ProjectImage.objects.exists()
    assert Testimonial.objects.count() == 6 and all(t.photo for t in Testimonial.objects.all())
    assert SiteSettings.load().whatsapp
    # CRM has a realistic pipeline
    assert Lead.objects.count() == 44
    assert set(Lead.objects.values_list("status", flat=True)) == set(Lead.Status.values)
    assert FollowUp.objects.filter(completed_at__isnull=True).exists()
    assert FollowUp.objects.filter(completed_at__isnull=False).exists()
    assert all(lead.activities.exists() for lead in Lead.objects.all())
    assert User.objects.filter(role=Role.STAFF).exists()

    out = services.clear_demo()
    assert out["deleted"] > 0 and out["restored"] > 0
    assert snapshot() == before
    assert not DemoObject.objects.exists() and not DemoChange.objects.exists()
    assert ServiceImage.objects.count() == 0


@pytest.mark.django_db
def test_real_enquiries_survive_demo_delete(seeded):
    services.load_demo()
    real = Lead.objects.create(name="Real Customer", phone="+919876543210")
    services.clear_demo()
    assert list(Lead.objects.values_list("pk", flat=True)) == [real.pk]


@pytest.mark.django_db
def test_load_twice_is_refused(seeded):
    services.load_demo()
    with pytest.raises(services.DemoAlreadyLoaded):
        services.load_demo()


@pytest.mark.django_db
def test_demo_api_is_owner_only(seeded):
    client = APIClient()
    User.objects.create_user(email="m@test.in", password="Manager-pass-123", full_name="M", role=Role.MANAGER)
    token = client.post("/api/v1/auth/login/", {"email": "m@test.in", "password": "Manager-pass-123"}, format="json").data["access"]
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
    assert client.get("/api/v1/demo/").status_code == 403

    token = client.post("/api/v1/auth/login/", {"email": "owner@test.in", "password": "Owner-pass-123"}, format="json").data["access"]
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
    assert client.get("/api/v1/demo/").data["loaded"] is False
    assert client.post("/api/v1/demo/").status_code == 201
    assert client.post("/api/v1/demo/").status_code == 409
    res = client.delete("/api/v1/demo/")
    assert res.status_code == 200 and res.data["loaded"] is False


@pytest.mark.django_db
def test_demo_quotations_and_numbering_restored(seeded):
    from apps.quotations.models import Quotation, QuotationSequence

    services.load_demo()
    quoted = Lead.objects.filter(status__in=["QUOTATION_SENT", "NEGOTIATION", "WON", "LOST"]).count()
    assert Quotation.objects.count() == quoted and quoted > 0
    assert all(q.items.exists() and q.total > 0 for q in Quotation.objects.all())
    assert Quotation.objects.filter(status="ACCEPTED").exists()
    services.clear_demo()
    assert Quotation.objects.count() == 0 and QuotationSequence.objects.count() == 0


@pytest.mark.django_db
def test_quotations_made_on_demo_enquiries_are_removed_with_demo(seeded):
    from apps.quotations import services as qs
    from apps.quotations.models import Quotation

    services.load_demo()
    lead = Lead.objects.filter(status="SITE_VISIT").first()
    draft = qs.defaults_for(lead)
    draft.pop("items"), draft.pop("rooms")
    draft["lead"] = lead
    qs.create_quotation(items=[{"description": "Test", "quantity": 1, "unit": "nos", "rate": 1000, "discount": 0, "tax_rate": 18}], **draft)
    services.clear_demo()
    assert Quotation.objects.count() == 0
