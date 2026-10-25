"""Plan-gate regressions (audit: the gaps between middleware and views).

The middleware only guards staff — owners sail past it — so every gated
endpoint needs its own view-level check, and the paths the middleware
lists have to match reality. Also locks the free dashboard carve-out: a
Basic account's home screen must keep answering, for staff too.
"""

import pytest
from django.contrib.auth import get_user_model
from rest_framework_simplejwt.tokens import AccessToken

from pgs.models import PG

User = get_user_model()


def _headers(user):
    return {"HTTP_AUTHORIZATION": f"Bearer {AccessToken.for_user(user)}"}


@pytest.fixture
def basic_tenant(db):
    """An owner whose only property has no subscription (i.e. Basic)."""
    owner = User.objects.create_user(
        username="basic_gate_owner",
        email="basic_gate@example.com",
        password="password123",
        role="OWNER",
    )
    pg = PG.objects.create(name="Basic Gate PG", address="x", capacity=4, owner=owner)
    return {"owner": owner, "pg": pg}


@pytest.mark.django_db
def test_recognize_face_gated_for_basic_owner(api_client, basic_tenant):
    response = api_client.post(
        "/api/attendance/recognize-face/",
        {"pg_id": basic_tenant["pg"].id},
        format="json",
        **_headers(basic_tenant["owner"]),
    )
    assert response.status_code == 402


@pytest.mark.django_db
def test_mark_attendance_gated_for_basic_owner(api_client, basic_tenant):
    """This endpoint was on the middleware's Premium list but had no view
    gate — and the middleware lets every owner past."""
    response = api_client.post(
        "/api/attendance/mark-attendance/",
        {"pg_id": basic_tenant["pg"].id},
        format="json",
        **_headers(basic_tenant["owner"]),
    )
    assert response.status_code == 402


@pytest.mark.django_db
def test_face_scan_gated_for_basic_owner(api_client, basic_tenant):
    """Same story for /api/face-recognition/scan/: no view gate, and not
    even listed in the middleware."""
    response = api_client.post(
        "/api/face-recognition/scan/",
        {"pg_id": basic_tenant["pg"].id},
        format="json",
        **_headers(basic_tenant["owner"]),
    )
    assert response.status_code == 402


@pytest.mark.django_db
def test_meal_attendance_report_gated_for_basic_owner(api_client, basic_tenant):
    """The report action carried no plan permission (the middleware covers
    staff only — owners bypass it)."""
    response = api_client.get(
        "/api/meal-attendance/report/",
        **_headers(basic_tenant["owner"]),
    )
    assert response.status_code == 402


@pytest.mark.django_db
def test_dashboard_summary_stays_free_for_basic_staff(api_client, db):
    """The home dashboard is deliberately free, but the middleware's
    /api/analytics/ prefix used to 403 staff on Basic before the view was
    ever reached."""
    pg = PG.objects.create(name="Basic Staff PG", address="x", capacity=4)
    manager = User.objects.create_user(
        username="basic_staff_manager",
        email="basic_staff@example.com",
        password="password123",
        role="MANAGER",
        pg=pg,
    )

    response = api_client.get("/api/analytics/summary/", **_headers(manager))

    assert response.status_code == 200
    assert response.data["properties"] == 1


@pytest.mark.django_db
def test_premium_analytics_still_locked_for_basic_staff(api_client, db):
    """The summary carve-out must not open the paid endpoints next to it."""
    pg = PG.objects.create(name="Basic Staff PG2", address="x", capacity=4)
    chef = User.objects.create_user(
        username="basic_staff_chef",
        email="basic_staff_chef@example.com",
        password="password123",
        role="CHEF",
        pg=pg,
    )

    response = api_client.get("/api/analytics/meal-prediction/", **_headers(chef))

    # Middleware (staff, not the summary path, Basic) refuses first.
    assert response.status_code == 403


@pytest.mark.django_db
def test_recognize_face_is_owner_or_manager_only(api_client, auth_headers, test_pg):
    """It used to be IsAuthenticated-only: any role reached the biometric
    endpoint (audit M3)."""
    response = api_client.post(
        "/api/attendance/recognize-face/",
        {"pg_id": test_pg.id},
        format="json",
        **auth_headers("chef"),
    )
    assert response.status_code == 403
