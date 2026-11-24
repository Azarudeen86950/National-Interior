from datetime import timedelta
from decimal import Decimal

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import Role, User
from apps.billing.models import Invoice
from apps.crm.models import Lead

ITEMS = [
    {"room": "Kitchen", "description": "Base cabinets", "quantity": "10", "unit": "rft", "rate": "1850", "discount": "0", "tax_rate": "18"},
    {"room": "Kitchen", "description": "Tall unit", "quantity": "1", "unit": "nos", "rate": "24000", "discount": "1000", "tax_rate": "18"},
]


def client_for(email, password, role):
    User.objects.create_user(email=email, password=password, full_name="Test User", role=role)
    c = APIClient()
    c.credentials(HTTP_AUTHORIZATION="Bearer " + c.post("/api/v1/auth/login/", {"email": email, "password": password}, format="json").data["access"])
    return c


@pytest.fixture
def owner(db):
    return client_for("o@test.in", "Owner-pass-123", Role.OWNER)


@pytest.fixture
def lead(db):
    return Lead.objects.create(name="Priya Raman", phone="+919876543210", location="Podanur", status=Lead.Status.QUOTATION_SENT)


def new_invoice(api, lead, **extra):
    body = {"lead": lead.pk if lead else None, "customer_name": "Priya Raman", "title": "Kitchen", "date": str(timezone.localdate()), "items": ITEMS, **extra}
    res = api.post("/api/v1/invoices/", body, format="json")
    assert res.status_code == 201, res.data
    return res.data


@pytest.mark.django_db
def test_draft_has_no_number_until_issued_and_numbers_have_no_gaps(owner, lead):
    a = new_invoice(owner, lead)
    b = new_invoice(owner, lead)
    assert a["number"] is None and a["payment_status"] == "DRAFT"
    assert a["total"] == "48970.00"  # (18500 + 23000) × 1.18
    owner.delete(f"/api/v1/invoices/{a['id']}/")  # deleting a draft leaves no gap
    issued = owner.post(f"/api/v1/invoices/{b['id']}/issue/").data
    assert issued["number"].endswith("/001") and issued["status"] == "ISSUED"
    lead.refresh_from_db()
    assert lead.status == Lead.Status.WON  # invoiced → client


@pytest.mark.django_db
def test_issued_invoice_is_locked_and_cannot_be_deleted(owner, lead):
    inv = new_invoice(owner, lead)
    owner.post(f"/api/v1/invoices/{inv['id']}/issue/")
    res = owner.patch(f"/api/v1/invoices/{inv['id']}/", {"title": "Changed"}, format="json")
    assert res.status_code == 400 and "locked" in str(res.data)
    assert owner.delete(f"/api/v1/invoices/{inv['id']}/").status_code == 400


@pytest.mark.django_db
def test_receipts_update_paid_balance_and_status(owner, lead):
    inv = owner.post(f"/api/v1/invoices/{new_invoice(owner, lead)['id']}/issue/").data
    total = Decimal(inv["total"])
    r1 = owner.post("/api/v1/receipts/", {"invoice": inv["id"], "amount": "20000", "mode": "UPI", "reference": "UTR123"}, format="json")
    assert r1.status_code == 201, r1.data
    got = owner.get(f"/api/v1/invoices/{inv['id']}/").data
    assert got["payment_status"] == "PARTLY_PAID" and Decimal(got["balance"]) == total - 20000
    over = owner.post("/api/v1/receipts/", {"invoice": inv["id"], "amount": str(total), "mode": "CASH"}, format="json")
    assert over.status_code == 400 and "still due" in str(over.data)
    owner.post("/api/v1/receipts/", {"invoice": inv["id"], "amount": str(total - 20000), "mode": "BANK"}, format="json")
    assert owner.get(f"/api/v1/invoices/{inv['id']}/").data["payment_status"] == "PAID"
    # Deleting a receipt puts the balance back.
    owner.delete(f"/api/v1/receipts/{r1.data['id']}/")
    assert Decimal(owner.get(f"/api/v1/invoices/{inv['id']}/").data["balance"]) == 20000


@pytest.mark.django_db
def test_advance_is_applied_when_the_invoice_is_issued(owner, lead):
    adv = owner.post("/api/v1/receipts/", {"lead": lead.pk, "amount": "10000", "mode": "UPI"}, format="json")
    assert adv.status_code == 201 and adv.data["invoice"] is None
    inv = owner.post(f"/api/v1/invoices/{new_invoice(owner, lead)['id']}/issue/").data
    assert inv["amount_paid"] == "10000.00" and inv["payment_status"] == "PARTLY_PAID"


@pytest.mark.django_db
def test_overdue_and_cancel_rules(owner, lead):
    day = timezone.localdate() - timedelta(days=40)
    inv = new_invoice(owner, lead, date=str(day), due_date=str(day + timedelta(days=7)))
    inv = owner.post(f"/api/v1/invoices/{inv['id']}/issue/").data
    assert inv["payment_status"] == "OVERDUE"
    assert owner.get("/api/v1/invoices/?payment=OVERDUE").data["count"] == 1
    assert owner.post(f"/api/v1/invoices/{inv['id']}/cancel/", {"reason": ""}, format="json").status_code == 400
    res = owner.post(f"/api/v1/invoices/{inv['id']}/cancel/", {"reason": "Wrong GST rate"}, format="json")
    assert res.data["status"] == "CANCELLED" and res.data["balance"] == "0.00"
    copy = owner.post(f"/api/v1/invoices/{inv['id']}/duplicate/").data
    assert copy["status"] == "DRAFT" and len(copy["items"]) == 2


@pytest.mark.django_db
def test_invoice_from_quotation_copies_items(owner, lead):
    q = owner.post(
        "/api/v1/quotations/",
        {"lead": lead.pk, "customer_name": "Priya Raman", "title": "Kitchen", "date": str(timezone.localdate()), "items": ITEMS},
        format="json",
    ).data
    d = owner.get(f"/api/v1/invoices/defaults/?quotation={q['id']}").data
    assert d["quotation"] == q["id"] and d["lead"] == lead.pk and len(d["items"]) == 2
    inv = new_invoice(owner, lead, quotation=q["id"], items=d["items"])
    assert inv["total"] == q["total"] and inv["quotation_number"] == q["number"]


@pytest.mark.django_db
def test_expenses_ledger_reports_and_clients(owner, lead):
    inv = owner.post(f"/api/v1/invoices/{new_invoice(owner, lead)['id']}/issue/").data
    owner.post("/api/v1/receipts/", {"invoice": inv["id"], "amount": "30000", "mode": "UPI"}, format="json")
    e = owner.post("/api/v1/expenses/", {"category": "MATERIAL", "description": "UPVC boards", "vendor": "Sri Ram Traders", "amount": "10000", "gst_amount": "1800", "mode": "BANK"}, format="json")
    assert e.status_code == 201 and e.data["total"] == "11800.00"
    bad = owner.post("/api/v1/expenses/", {"category": "MATERIAL", "description": "x", "amount": "100", "gst_amount": "90"}, format="json")
    assert bad.status_code == 400 and "gst_amount" in bad.data

    book = owner.get("/api/v1/billing/ledger/").data
    assert Decimal(book["total_in"]) == 30000 and Decimal(book["total_out"]) == Decimal("11800") and Decimal(book["closing"]) == Decimal("18200")
    st = owner.get(f"/api/v1/billing/ledger/?lead={lead.pk}").data
    assert Decimal(st["closing"]) == Decimal(inv["total"]) - 30000

    rep = owner.get("/api/v1/billing/reports/").data
    assert Decimal(rep["gst"]["input"]) == Decimal("1800") and Decimal(rep["gst"]["net_payable"]) == Decimal(rep["gst"]["output"]) - 1800
    assert Decimal(rep["outstanding"]["total"]) == Decimal(inv["total"]) - 30000

    clients = owner.get("/api/v1/clients/").data["results"]
    assert clients[0]["name"] == "Priya Raman" and Decimal(str(clients[0]["due"])) == Decimal(inv["total"]) - 30000
    assert owner.get("/api/v1/billing/reports/analytics/?months=6").status_code == 200


@pytest.mark.django_db
def test_pdfs_render(owner, lead):
    inv = owner.post(f"/api/v1/invoices/{new_invoice(owner, lead)['id']}/issue/").data
    r = owner.post("/api/v1/receipts/", {"invoice": inv["id"], "amount": "5000", "mode": "CASH"}, format="json").data
    for url in (f"/api/v1/invoices/{inv['id']}/pdf/", f"/api/v1/receipts/{r['id']}/pdf/"):
        res = owner.get(url)
        assert res.status_code == 200 and res["Content-Type"] == "application/pdf" and res.content[:4] == b"%PDF"


@pytest.mark.django_db
def test_staff_cannot_open_accounts_but_can_see_clients(db, lead):
    staff = client_for("s@test.in", "Staff-pass-123", Role.STAFF)
    for url in ("/api/v1/invoices/", "/api/v1/receipts/", "/api/v1/expenses/", "/api/v1/billing/ledger/", "/api/v1/billing/reports/"):
        assert staff.get(url).status_code == 403, url
    assert staff.get("/api/v1/clients/").status_code == 200


@pytest.mark.django_db
def test_settings_prefixes_must_differ_and_bank_details_are_checked(owner):
    res = owner.patch("/api/v1/quotation-settings/", {"invoice_prefix": "NI-QT"}, format="json")
    assert res.status_code == 400 and "different" in str(res.data)
    res = owner.patch("/api/v1/quotation-settings/", {"bank_ifsc": "SBIN123"}, format="json")
    assert res.status_code == 400
    res = owner.patch("/api/v1/quotation-settings/", {"bank_account_number": "123456789012", "bank_ifsc": "sbin0001234", "upi_id": "national@okhdfcbank"}, format="json")
    assert res.status_code == 200 and res.data["bank_ifsc"] == "SBIN0001234"
    assert Invoice.objects.count() == 0
