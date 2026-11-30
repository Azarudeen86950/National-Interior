import pytest
from django.core.management import call_command
from rest_framework.test import APIClient

from apps.accounts.models import Role, User
from apps.crm.models import Lead, LeadActivity
from apps.website.models import Service


@pytest.fixture
def seeded(db):
    call_command("seed_national", owner_email="owner@test.in", owner_password="Owner-pass-123", verbosity=0)


@pytest.fixture
def client():
    return APIClient()


def login(client, email, password):
    res = client.post("/api/v1/auth/login/", {"email": email, "password": password}, format="json")
    assert res.status_code == 200, res.data
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {res.data['access']}")
    return res


@pytest.mark.django_db
def test_home_endpoint_returns_seeded_content(seeded, client):
    res = client.get("/api/v1/website/home/")
    assert res.status_code == 200
    lines = {s["business_line"] for s in res.data["services"]}
    assert lines == {"UPVC", "PLYWOOD"}
    assert len(res.data["process"]) == 6
    assert [m["name"] for m in res.data["materials"]][:2] == ["UPVC", "Plywood"]


@pytest.mark.django_db
def test_unpublished_service_is_hidden(seeded, client):
    Service.objects.filter(slug="upvc-modular-kitchens").update(is_published=False)
    assert client.get("/api/v1/website/services/upvc-modular-kitchens/").status_code == 404


@pytest.mark.django_db
def test_enquiry_creates_lead_with_timeline(seeded, client):
    res = client.post(
        "/api/v1/website/enquiry/",
        {"name": "Priya", "phone": "98765 43210", "location": "Podanur", "service": "plywood-wardrobes", "property_type": "APARTMENT"},
        format="json",
    )
    assert res.status_code == 201, res.data
    lead = Lead.objects.get()
    assert lead.phone == "+919876543210"
    assert lead.business_line == "PLYWOOD"
    assert lead.service_label == "Plywood Wardrobes"
    assert lead.activities.filter(kind=LeadActivity.Kind.CREATED).exists()


@pytest.mark.django_db
def test_repeat_enquiry_updates_existing_customer_instead_of_duplicating(seeded, client):
    url = "/api/v1/website/enquiry/"
    first = client.post(url, {"name": "Priya", "phone": "98765 43210", "location": "Podanur", "budget": "2L"}, format="json")
    # Same number written differently; new email and timeline, blank location must not wipe the old one.
    again = client.post(
        url,
        {"name": "Priya", "phone": "+91 9876543210", "email": "priya@example.com", "location": "", "timeline": "Next month",
         "message": "Also need a wardrobe"},
        format="json",
    )
    assert again.status_code == 201, again.data
    assert again.data["reference"] == first.data["reference"]
    lead = Lead.objects.get()
    assert (lead.email, lead.location, lead.budget, lead.timeline) == ("priya@example.com", "Podanur", "2L", "Next month")
    assert lead.message == "Also need a wardrobe"
    note = lead.activities.filter(kind=LeadActivity.Kind.CREATED).first().text
    assert note.startswith("Enquired again") and "email" in note and "timeline" in note and "location" not in note


@pytest.mark.django_db
def test_repeat_enquiry_reopens_closed_lead(seeded, client):
    url = "/api/v1/website/enquiry/"
    client.post(url, {"name": "Arun", "phone": "9876500000"}, format="json")
    Lead.objects.update(status=Lead.Status.LOST, lost_reason="Budget")
    client.post(url, {"name": "Arun", "phone": "9876500000"}, format="json")
    lead = Lead.objects.get()
    assert lead.status == Lead.Status.NEW and lead.lost_reason == ""
    assert lead.activities.filter(kind=LeadActivity.Kind.STATUS, text__startswith="Lost → New").exists()


@pytest.mark.django_db
def test_different_numbers_create_separate_leads(seeded, client):
    client.post("/api/v1/website/enquiry/", {"name": "Anitha", "phone": "9876500001"}, format="json")
    client.post("/api/v1/website/enquiry/", {"name": "Bala", "phone": "9876500002"}, format="json")
    assert Lead.objects.count() == 2


@pytest.mark.django_db
def test_enquiry_rejects_bad_phone_and_ignores_honeypot(seeded, client):
    assert client.post("/api/v1/website/enquiry/", {"name": "X", "phone": "123"}, format="json").status_code == 400
    res = client.post("/api/v1/website/enquiry/", {"name": "Bot", "phone": "9876543210", "website": "spam"}, format="json")
    assert res.status_code == 201
    assert Lead.objects.count() == 0


@pytest.mark.django_db
def test_login_sets_refresh_cookie_and_refresh_works(seeded, client):
    res = login(client, "owner@test.in", "Owner-pass-123")
    assert "ni_refresh" in res.cookies
    client.credentials()
    res = client.post("/api/v1/auth/refresh/")
    assert res.status_code == 200 and res.data["access"]


@pytest.mark.django_db
def test_staff_cannot_edit_cms_but_can_work_leads(seeded, client):
    User.objects.create_user(email="staff@test.in", password="Staff-pass-123", full_name="Staff", role=Role.STAFF)
    login(client, "staff@test.in", "Staff-pass-123")
    assert client.patch("/api/v1/cms/settings/", {"phone": "1"}, format="json").status_code == 403
    assert client.get("/api/v1/crm/leads/").status_code == 200


@pytest.mark.django_db
def test_lead_pipeline(seeded, client):
    login(client, "owner@test.in", "Owner-pass-123")
    res = client.post("/api/v1/crm/leads/", {"name": "Karthik", "phone": "9876500000", "source": "PHONE"}, format="json")
    assert res.status_code == 201, res.data
    lead_id = res.data["id"]
    res = client.post(f"/api/v1/crm/leads/{lead_id}/status/", {"status": "LOST"}, format="json")
    assert res.status_code == 400  # reason required
    res = client.post(f"/api/v1/crm/leads/{lead_id}/follow-ups/", {"due_at": "2030-01-01T10:00:00+05:30", "kind": "CALL"}, format="json")
    assert res.status_code == 200 and len(res.data["follow_ups"]) == 1
    res = client.post(f"/api/v1/crm/leads/{lead_id}/status/", {"status": "SITE_VISIT", "note": "Visit fixed"}, format="json")
    assert res.data["status"] == "SITE_VISIT"
    res = client.get("/api/v1/analytics/dashboard/")
    assert res.status_code == 200 and res.data["kpis"]["new_enquiries"] == 1


@pytest.mark.django_db
def test_cms_service_update_accepts_multipart_lists(seeded, client):
    login(client, "owner@test.in", "Owner-pass-123")
    service = Service.objects.get(slug="plywood-wardrobes")
    res = client.patch(
        f"/api/v1/cms/services/{service.pk}/",
        {"highlights": '["One", " Two ", ""]', "is_featured": "false"},
        format="multipart",
    )
    assert res.status_code == 200, res.data
    service.refresh_from_db()
    assert service.highlights == ["One", "Two"]
    assert service.is_featured is False


@pytest.mark.django_db
def test_quotation_status_requires_amount_and_records_it(seeded, client):
    login(client, "owner@test.in", "Owner-pass-123")
    lead_id = client.post("/api/v1/crm/leads/", {"name": "Queenie", "phone": "9876500001", "source": "PHONE"}, format="json").data["id"]
    res = client.post(f"/api/v1/crm/leads/{lead_id}/status/", {"status": "QUOTATION_SENT"}, format="json")
    assert res.status_code == 400 and "quoted_amount" in res.data
    res = client.post(
        f"/api/v1/crm/leads/{lead_id}/status/",
        {"status": "QUOTATION_SENT", "quoted_amount": 245000, "quotation_details": "Kitchen with 2 finish options"},
        format="json",
    )
    assert res.status_code == 200, res.data
    assert res.data["status"] == "QUOTATION_SENT"
    assert res.data["quoted_amount"] == "245000"
    assert res.data["quotation_details"] == "Kitchen with 2 finish options"
    assert Lead.objects.get(pk=lead_id).quotation_sent_at
    assert "₹2,45,000" in res.data["activities"][0]["text"]


@pytest.mark.django_db
def test_status_counts_match_each_filter(seeded, client):
    login(client, "owner@test.in", "Owner-pass-123")
    for i, status in enumerate(["NEW", "NEW", "CONTACTED", "WON"]):
        Lead.objects.create(name=f"L{i}", phone=f"+91987650000{i}", status=status, source="PHONE")
    counts = client.get("/api/v1/crm/leads/counts/").data
    assert counts["all"] == 4 and counts["open"] == 3 and counts["NEW"] == 2 and counts["QUOTATION_SENT"] == 0
    for status in ["NEW", "CONTACTED", "WON", "QUOTATION_SENT"]:
        listed = client.get(f"/api/v1/crm/leads/?status={status}").data["count"]
        assert listed == counts[status]
    assert client.get("/api/v1/crm/leads/?open=true").data["count"] == counts["open"]


@pytest.mark.django_db
def test_enquiry_name_validation(seeded, client):
    url = "/api/v1/website/enquiry/"
    for bad in ["A", "12345", "<script>alert(1)</script>"]:
        res = client.post(url, {"name": bad, "phone": "9876543210"}, format="json")
        assert res.status_code == 400 and "name" in res.data, bad
    for good in ["ப்ரியா", "D'Souza", "  Arun   Kumar "]:
        assert client.post(url, {"name": good, "phone": "9876543210"}, format="json").status_code == 201, good
    assert Lead.objects.get().name == "Arun Kumar"  # trimmed and collapsed


@pytest.mark.django_db
def test_admin_form_validation(seeded, client):
    login(client, "owner@test.in", "Owner-pass-123")
    res = client.post("/api/v1/users/", {"email": "s@test.in", "full_name": "Sam", "phone": "12345", "role": "STAFF", "password": "Strong-pass-9"}, format="json")
    assert res.status_code == 400 and "phone" in res.data
    res = client.patch("/api/v1/cms/settings/", {"gstin": "nope", "whatsapp": "98765", "year_established": 1900, "phone": "abc"}, format="json")
    assert res.status_code == 400 and {"gstin", "whatsapp", "year_established", "phone"} <= set(res.data)
    res = client.post("/api/v1/auth/change-password/", {"current_password": "Owner-pass-123", "new_password": "Owner-pass-123"}, format="json")
    assert res.status_code == 400 and "new_password" in res.data
    lead_id = client.post("/api/v1/crm/leads/", {"name": "Karthik", "phone": "9876500000", "source": "PHONE"}, format="json").data["id"]
    res = client.post(f"/api/v1/crm/leads/{lead_id}/follow-ups/", {"due_at": "2020-01-01T10:00:00+05:30", "kind": "CALL"}, format="json")
    assert res.status_code == 400 and "due_at" in res.data


@pytest.mark.django_db
def test_legal_pages_are_editable_and_restorable(seeded, client):
    from datetime import date

    from apps.website.models import LegalPage

    pub = client.get("/api/v1/website/legal/privacy-policy/")
    assert pub.status_code == 200 and "{business_name}" in pub.data["body"]
    assert client.get("/api/v1/website/legal/terms-and-conditions/").status_code == 200
    assert client.get("/api/v1/website/legal/cookie-policy/").status_code == 404
    assert client.patch("/api/v1/cms/legal/privacy-policy/", {"body": "x" * 60}, format="json").status_code == 401

    login(client, "owner@test.in", "Owner-pass-123")
    LegalPage.objects.filter(slug="privacy-policy").update(updated_on=date(2020, 1, 1))
    bad = client.patch("/api/v1/cms/legal/privacy-policy/", {"body": "too short", "title": "**"}, format="json")
    assert bad.status_code == 400 and {"body", "title"} <= set(bad.data)
    ok = client.patch("/api/v1/cms/legal/privacy-policy/", {"title": "Our *Privacy*", "body": "## Hello\n\nWe keep your data safe and never sell it to anyone."}, format="json")
    assert ok.status_code == 200 and ok.data["updated_on"] != "2020-01-01"
    assert client.get("/api/v1/website/legal/privacy-policy/").data["title"] == "Our *Privacy*"
    reset = client.post("/api/v1/cms/legal/privacy-policy/reset/")
    assert reset.status_code == 200 and reset.data["title"] == "Privacy *Policy.*"
    assert len(client.get("/api/v1/cms/legal/").data) == 2


def test_seed_content_has_no_polywood(db):
    """The business works in UPVC and Plywood only; nothing on a freshly seeded site should mention Polywood."""
    import json
    import re

    from django.core.management import call_command
    from django.db import models as dj

    from apps.website import models as W

    call_command("seed_national", owner_email="o@test.in", owner_password="Owner-pass-123", verbosity=0)
    found = []
    for M in (W.SiteSettings, W.HeroSlide, W.Service, W.Project, W.Faq, W.ProcessStep, W.MaterialProfile, W.LegalPage, W.Testimonial):
        for obj in M.objects.all():
            for f in M._meta.concrete_fields:
                if isinstance(f, (dj.CharField, dj.TextField, dj.JSONField)):
                    value = getattr(obj, f.name)
                    if value and re.search("polywood|PVC-based", value if isinstance(value, str) else json.dumps(value), re.I):
                        found.append(f"{M.__name__}.{f.name}")
    assert found == []
    assert [m.name for m in W.MaterialProfile.objects.filter(is_ours=True).order_by("order")] == ["UPVC", "Plywood"]
