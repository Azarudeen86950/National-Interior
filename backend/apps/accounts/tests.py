import pytest
from django.conf import settings
from rest_framework.test import APIClient

from apps.accounts.models import Role, User

PASSWORD = "Owner-pass-123"


def _login(email, password=PASSWORD):
    c = APIClient()
    res = c.post("/api/v1/auth/login/", {"email": email, "password": password}, format="json")
    assert res.status_code == 200, res.data
    c.credentials(HTTP_AUTHORIZATION=f"Bearer {res.data['access']}")
    return c


@pytest.fixture
def owner(db):
    return User.objects.create_superuser(email="owner@test.in", password=PASSWORD, full_name="Owner")


def test_demoted_owner_loses_django_admin_rights(owner):
    other = User.objects.create_superuser(email="second@test.in", password=PASSWORD, full_name="Second owner")
    res = _login(owner.email).patch(f"/api/v1/users/{other.pk}/", {"role": Role.STAFF}, format="json")
    assert res.status_code == 200, res.data
    other.refresh_from_db()
    assert not other.is_superuser and not other.is_staff


def test_changing_password_signs_out_other_sessions(owner):
    stolen = _login(owner.email)  # e.g. a browser left logged in elsewhere
    me = _login(owner.email)
    res = me.post("/api/v1/auth/change-password/", {"current_password": PASSWORD, "new_password": "Brand-new-pass-456"}, format="json")
    assert res.status_code == 204
    assert stolen.post("/api/v1/auth/refresh/").status_code == 401
    assert me.post("/api/v1/auth/refresh/").status_code == 200  # this browser stays signed in


def test_owner_password_reset_signs_out_that_user(owner):
    staff = User.objects.create_user(email="staff@test.in", password=PASSWORD, full_name="Staff", role=Role.STAFF)
    session = _login(staff.email)
    _login(owner.email).patch(f"/api/v1/users/{staff.pk}/", {"password": "Brand-new-pass-456"}, format="json")
    assert session.post("/api/v1/auth/refresh/").status_code == 401
