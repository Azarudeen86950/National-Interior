from datetime import timedelta
from decimal import Decimal

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import Role, User
from apps.crm.models import FollowUp, Lead


def client_for(email, role):
    user = User.objects.create_user(email=email, password="Pass-word-123", full_name=email.split("@")[0].title(), role=role)
    c = APIClient()
    c.credentials(HTTP_AUTHORIZATION="Bearer " + c.post("/api/v1/auth/login/", {"email": email, "password": "Pass-word-123"}, format="json").data["access"])
    return c, user


@pytest.mark.django_db
def test_tasks_mine_team_tick_and_permissions():
    owner, o = client_for("owner@test.in", Role.OWNER)
    staff, st = client_for("staff@test.in", Role.STAFF)
    today = timezone.localdate()

    assert owner.post("/api/v1/crm/tasks/", {"title": "x"}, format="json").status_code == 400
    assert owner.post("/api/v1/crm/tasks/", {"title": "Old", "due_date": str(today - timedelta(days=1))}, format="json").status_code == 400
    mine = owner.post("/api/v1/crm/tasks/", {"title": "Order hinges", "due_date": str(today)}, format="json").data
    given = owner.post("/api/v1/crm/tasks/", {"title": "Measure kitchen", "assigned_to": st.pk}, format="json").data
    assert mine["assigned_to"] == o.pk and given["assigned_to_name"] == "Staff"

    # Staff can't hand tasks to others, sees only their own list, and can't delete tasks they didn't add.
    assert staff.post("/api/v1/crm/tasks/", {"title": "For owner", "assigned_to": o.pk}, format="json").status_code == 400
    assert [t["title"] for t in staff.get("/api/v1/crm/tasks/?scope=team").data["results"]] == ["Measure kitchen"]
    assert staff.delete(f"/api/v1/crm/tasks/{given['id']}/").status_code == 403
    assert staff.patch(f"/api/v1/crm/tasks/{mine['id']}/", {"done": True}, format="json").status_code == 404

    # Ticking off: stays in today's list (so it can be undone), counts drop, and reopening works.
    assert owner.get("/api/v1/analytics/dashboard/").data["kpis"]["my_tasks_today"] == 1
    done = owner.patch(f"/api/v1/crm/tasks/{mine['id']}/", {"done": True}, format="json").data
    assert done["is_done"] and owner.get("/api/v1/analytics/dashboard/").data["kpis"]["my_tasks_today"] == 0
    assert len(owner.get("/api/v1/crm/tasks/").data["results"]) == 1
    assert owner.patch(f"/api/v1/crm/tasks/{mine['id']}/", {"done": False}, format="json").data["is_done"] is False
    assert len(owner.get("/api/v1/crm/tasks/?scope=team").data["results"]) == 2


@pytest.mark.django_db
def test_dashboard_blocks():
    owner, o = client_for("owner@test.in", Role.OWNER)
    staff, st = client_for("staff@test.in", Role.STAFF)
    now = timezone.now()
    old = Lead.objects.create(name="Waiting Long", phone="+919000000001")
    Lead.objects.filter(pk=old.pk).update(created_at=now - timedelta(days=10))
    new = Lead.objects.create(name="Fresh Lead", phone="+919000000002")
    Lead.objects.create(name="Called Already", phone="+919000000003", status=Lead.Status.CONTACTED)
    FollowUp.objects.create(lead=new, due_at=now - timedelta(minutes=5), assigned_to=o)
    FollowUp.objects.create(lead=new, due_at=now + timedelta(minutes=1), assigned_to=st)
    FollowUp.objects.create(lead=new, due_at=now + timedelta(days=3), assigned_to=o)

    d = owner.get("/api/v1/analytics/dashboard/").data
    assert d["kpis"]["new_enquiries"] == 2  # last 7 days
    assert [l["name"] for l in d["waiting_first_call"]] == ["Waiting Long", "Fresh Lead"]  # oldest first; contacted ones excluded
    assert d["my_follow_ups_count"] == 1 and d["my_follow_ups"][0]["lead_name"] == "Fresh Lead"
    assert d["money"]["to_collect"] == 0 and d["money"]["gst_payable_month"] == 0
    assert staff.get("/api/v1/analytics/dashboard/").data["money"] is None  # money blocks are owner/manager only

    # Money: an issued invoice, a part payment and a bill this month.
    lead = Lead.objects.create(name="Paying Client", phone="+919000000004")
    inv = owner.post("/api/v1/invoices/", {"lead": lead.pk, "customer_name": "Paying Client", "title": "Kitchen", "date": str(timezone.localdate()),
                                           "items": [{"description": "Cabinets", "quantity": "1", "unit": "nos", "rate": "10000", "tax_rate": "18"}]}, format="json").data
    owner.post(f"/api/v1/invoices/{inv['id']}/issue/")
    owner.post("/api/v1/receipts/", {"invoice": inv["id"], "amount": "4000", "mode": "UPI"}, format="json")
    owner.post("/api/v1/expenses/", {"category": "MATERIAL", "description": "Boards", "amount": "1000", "gst_amount": "180"}, format="json")
    m = owner.get("/api/v1/analytics/dashboard/").data["money"]
    assert Decimal(str(m["invoiced_month"])) == 11800 and Decimal(str(m["collected_month"])) == 4000 and Decimal(str(m["to_collect"])) == 7800
    assert Decimal(str(m["gst_payable_month"])) == Decimal("1800") - Decimal("180")
