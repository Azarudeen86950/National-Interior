from decimal import Decimal

import pytest
from django.core.management import call_command
from rest_framework.test import APIClient

from apps.accounts.models import Role, User
from apps.crm.models import Lead

from .calc import compute, rupees_in_words

ITEMS = [
    {"room": "Kitchen", "description": "UPVC base cabinets", "specification": "Teak laminate, soft-close", "quantity": "12", "unit": "rft", "rate": "1850", "discount": "0", "tax_rate": "18"},
    {"room": "Kitchen", "description": "Tall pantry unit", "quantity": "1", "unit": "nos", "rate": "24000", "discount": "1000", "tax_rate": "18"},
    {"room": "Master bedroom", "description": "Sliding wardrobe", "quantity": "56", "unit": "sq.ft", "rate": "1450", "tax_rate": "18"},
]


@pytest.fixture
def api(db):
    call_command("seed_national", owner_email="owner@test.in", owner_password="Owner-pass-123", verbosity=0)
    c = APIClient()
    token = c.post("/api/v1/auth/login/", {"email": "owner@test.in", "password": "Owner-pass-123"}, format="json").data["access"]
    c.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
    return c


@pytest.fixture
def lead(db):
    return Lead.objects.create(name="Priya Raman", phone="+919876543210", location="Podanur", service_label="UPVC Modular Kitchens", business_line="UPVC")


def _create(api, lead, **extra):
    draft = api.get(f"/api/v1/quotations/defaults/?lead={lead.pk}").data
    body = {**draft, "items": ITEMS, **extra}
    res = api.post("/api/v1/quotations/", body, format="json")
    assert res.status_code == 201, res.data
    return res.data


def test_calc_intra_inter_and_extra_discount():
    t = compute(ITEMS, tax_mode="INTRA", extra_discount=0)
    # 22200 + 23000 + 81200
    assert t.taxable_total == Decimal("126400.00")
    assert t.cgst_total == t.sgst_total == Decimal("11376.00")
    assert t.total == Decimal("149152.00")
    assert compute(ITEMS, tax_mode="INTER").igst_total == Decimal("22752.00")
    d = compute(ITEMS, tax_mode="INTRA", extra_discount=6400)
    assert d.taxable_total == Decimal("120000.00") and d.total == Decimal("141600.00")
    assert rupees_in_words(141600) == "Rupees one lakh forty-one thousand six hundred only"


def test_defaults_are_prefilled_from_enquiry(api, lead):
    d = api.get(f"/api/v1/quotations/defaults/?lead={lead.pk}").data
    assert d["customer_name"] == "Priya Raman" and d["site_address"] == "Podanur"
    assert d["title"] == "UPVC Modular Kitchens" and d["business_line"] == "UPVC"
    assert sum(s["percent"] for s in d["payment_schedule"]) == 100 and d["terms"]


def test_create_numbers_totals_and_pdf(api, lead):
    q1 = _create(api, lead)
    q2 = _create(api, lead)
    assert q1["number"].endswith("/001") and q2["number"].endswith("/002")
    assert q1["total"] == "149152.00" and len(q1["items"]) == 3
    assert q1["items"][1]["amount"] == "23000.00"
    res = api.get(f"/api/v1/quotations/{q1['id']}/pdf/")
    assert res.status_code == 200 and res["Content-Type"] == "application/pdf"
    assert res.content[:5] == b"%PDF-" and len(res.content) > 3000
    assert lead.activities.filter(text__contains=q1["number"]).exists()


def test_edit_items_recalculates(api, lead):
    q = _create(api, lead)
    res = api.patch(f"/api/v1/quotations/{q['id']}/", {"items": ITEMS[:1], "tax_mode": "NONE"}, format="json")
    assert res.status_code == 200, res.data
    assert res.data["total"] == "22200.00" and len(res.data["items"]) == 1


def test_mark_sent_then_accepted_moves_enquiry(api, lead):
    q = _create(api, lead)
    api.post(f"/api/v1/quotations/{q['id']}/mark/", {"status": "SENT"}, format="json")
    lead.refresh_from_db()
    assert lead.status == Lead.Status.QUOTATION_SENT and lead.quoted_amount == Decimal("149152")
    assert q["number"] in lead.quotation_details
    res = api.post(f"/api/v1/quotations/{q['id']}/mark/", {"status": "ACCEPTED"}, format="json")
    assert res.data["status"] == "ACCEPTED"
    lead.refresh_from_db()
    assert lead.status == Lead.Status.WON


def test_revision_copies_items_with_new_number(api, lead):
    q = _create(api, lead)
    res = api.post(f"/api/v1/quotations/{q['id']}/duplicate/")
    assert res.data["number"] != q["number"] and res.data["revision_of"] == q["id"]
    assert res.data["status"] == "DRAFT" and len(res.data["items"]) == 3 and res.data["total"] == q["total"]


def test_validation(api, lead):
    draft = api.get(f"/api/v1/quotations/defaults/?lead={lead.pk}").data
    assert api.post("/api/v1/quotations/", {**draft, "items": []}, format="json").status_code == 400
    bad = {**draft, "items": ITEMS, "payment_schedule": [{"label": "Advance", "percent": 60}]}
    res = api.post("/api/v1/quotations/", bad, format="json")
    assert res.status_code == 400 and "payment_schedule" in res.data


def test_staff_can_quote_but_not_delete(api, lead):
    q = _create(api, lead)
    User.objects.create_user(email="s@test.in", password="Staff-pass-123", full_name="S", role=Role.STAFF)
    c = APIClient()
    c.credentials(HTTP_AUTHORIZATION="Bearer " + c.post("/api/v1/auth/login/", {"email": "s@test.in", "password": "Staff-pass-123"}, format="json").data["access"])
    assert c.get(f"/api/v1/quotations/?lead={lead.pk}").data["count"] == 1
    assert c.delete(f"/api/v1/quotations/{q['id']}/").status_code == 403


def test_letterpad_pdf_and_quotation_use_letterpad_contacts(api, lead):
    res = api.get("/api/v1/letterpad/")
    assert res.status_code == 200 and res["Content-Type"] == "application/pdf" and res.content[:5] == b"%PDF-"
    from .letterpad import contact_lines

    c = contact_lines()
    assert c["whatsapp"] == ["+91 96296 97892", "+91 90252 47892"]
    assert c["instagram"] == "@national_interior_"
    assert c["location"][0] == "Podanur, Coimbatore"


# --- Logic review 2026-11-20 -------------------------------------------------------


def test_correcting_a_sent_quotation_updates_the_enquiry_amount(api, lead):
    q = _create(api, lead)
    api.post(f"/api/v1/quotations/{q['id']}/mark/", {"status": "SENT"}, format="json")
    res = api.patch(f"/api/v1/quotations/{q['id']}/", {"items": ITEMS[:1]}, format="json")
    assert res.status_code == 200, res.data
    lead.refresh_from_db()
    assert lead.quoted_amount == Decimal(res.data["total"])


def test_correcting_a_draft_leaves_the_enquiry_amount_alone(api, lead):
    q = _create(api, lead)
    api.patch(f"/api/v1/quotations/{q['id']}/", {"items": ITEMS[:1]}, format="json")
    lead.refresh_from_db()
    assert lead.quoted_amount is None


def test_defaults_ignore_a_bad_lead_id(api):
    assert api.get("/api/v1/quotations/defaults/?lead=abc").status_code == 200


def test_valid_until_checked_against_saved_date_on_partial_update(api, lead):
    q = _create(api, lead)
    res = api.patch(f"/api/v1/quotations/{q['id']}/", {"valid_until": "2000-01-01"}, format="json")
    assert res.status_code == 400


@pytest.mark.django_db
def test_quotation_field_validation(api, lead):
    draft = api.get(f"/api/v1/quotations/defaults/?lead={lead.pk}").data
    bad = {
        **draft,
        "items": [{**ITEMS[1], "discount": "999999"}],
        "customer_gstin": "33ABC",
        "customer_phone": "123",
        "customer_name": "<b>",
    }
    res = api.post("/api/v1/quotations/", bad, format="json")
    assert res.status_code == 400
    assert {"customer_gstin", "customer_phone", "customer_name", "items"} <= set(res.data)
    # Lower-case GSTIN is accepted and stored upper-case; blank stays optional.
    ok = _create(api, lead, customer_gstin="33abcde1234f1z5")
    assert ok["customer_gstin"] == "33ABCDE1234F1Z5"
    assert _create(api, lead, customer_gstin="")["customer_gstin"] == ""


@pytest.mark.django_db
def test_quotation_settings_validation(api):
    res = api.patch("/api/v1/quotation-settings/", {"valid_days": 0, "number_prefix": "NI QT!", "gstin": "bad"}, format="json")
    assert res.status_code == 400 and {"valid_days", "number_prefix", "gstin"} <= set(res.data)
    res = api.patch("/api/v1/quotation-settings/", {"number_prefix": "ni-qt"}, format="json")
    assert res.status_code == 200 and res.data["number_prefix"] == "NI-QT"


@pytest.mark.django_db
def test_extra_discount_over_total_is_reported_on_that_field(api, lead):
    draft = api.get(f"/api/v1/quotations/defaults/?lead={lead.pk}").data
    res = api.post("/api/v1/quotations/", {**draft, "items": ITEMS[:1], "extra_discount": "99999999"}, format="json")
    assert res.status_code == 400 and "extra_discount" in res.data, res.data
