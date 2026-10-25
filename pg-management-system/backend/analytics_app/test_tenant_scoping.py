"""Tenant-scoping and plan-gate regressions for the analytics views.

Every hole locked here was real: omitting ``?pg_id=`` exported the whole
platform, a supplied foreign id passed the old subscription-only check
(only the *subscription* was ever looked at, not who owns the property),
and staff could re-point reports by appending the parameter. The views
must always filter with ``request.analytics_pg_ids`` — never "all rows".
"""

from datetime import timedelta

import pytest
from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework_simplejwt.tokens import AccessToken

from analytics_app.models import MealAnalyticsLog
from billing.models import Subscription
from pgs.models import PG, Room
from residents.models import Resident

User = get_user_model()


def _headers(user):
    return {"HTTP_AUTHORIZATION": f"Bearer {AccessToken.for_user(user)}"}


@pytest.fixture
def victim_tenant(db):
    """A second, Premium tenant the test owner must never read.

    Its resident and meal log are the canary: they must not surface in the
    attacker's exports or report counts no matter what they pass.
    """
    victim_owner = User.objects.create_user(
        username="victim_owner",
        email="victim@example.com",
        password="password123",
        role="OWNER",
    )
    victim_pg = PG.objects.create(
        name="Victim PG", address="Secret street", capacity=8, owner=victim_owner
    )
    Subscription.objects.create(
        pg=victim_pg,
        plan="PREMIUM",
        status="ACTIVE",
        start_date=timezone.now(),
        end_date=timezone.now() + timedelta(days=30),
    )
    room = Room.objects.create(pg=victim_pg, room_number="101", floor=1, capacity=2)
    resident = Resident.objects.create(
        name="Victim Resident", phone="9999999999", room=room, status="ACTIVE"
    )
    MealAnalyticsLog.objects.create(resident=resident, meal_type="BREAKFAST")
    return {"owner": victim_owner, "pg": victim_pg, "resident": resident}


@pytest.mark.django_db
def test_export_without_pg_id_stays_on_own_properties(
    api_client, auth_headers, test_pg, victim_tenant
):
    """Omitting ?pg_id= used to dump every tenant's residents (C1)."""
    own_room = Room.objects.create(pg=test_pg, room_number="201", floor=1, capacity=2)
    Resident.objects.create(
        name="Our Resident", phone="1111111111", room=own_room, status="ACTIVE"
    )

    response = api_client.get(
        "/api/analytics/export/?type=residents", **auth_headers("owner")
    )

    assert response.status_code == 200
    body = response.content.decode()
    assert "Our Resident" in body
    assert "Victim Resident" not in body


@pytest.mark.django_db
def test_export_rejects_foreign_pg_id(api_client, auth_headers, test_pg, victim_tenant):
    """A supplied foreign id used to pass the subscription-only gate (C2)."""
    response = api_client.get(
        f"/api/analytics/export/?type=residents&pg_id={victim_tenant['pg'].id}",
        **auth_headers("owner"),
    )
    # 404, not 403: never confirm another tenant's property exists.
    assert response.status_code == 404


@pytest.mark.django_db
def test_export_accepts_own_pg_id(api_client, auth_headers, test_pg):
    """The legitimate path — picking one's own property — must still work."""
    response = api_client.get(
        f"/api/analytics/export/?type=residents&pg_id={test_pg.id}",
        **auth_headers("owner"),
    )
    assert response.status_code == 200


@pytest.mark.django_db
def test_resident_report_counts_only_own_properties(
    api_client, auth_headers, test_pg, victim_tenant
):
    """The victim's resident must not be counted for the attacker (C1)."""
    response = api_client.get(
        "/api/analytics/reports/residents/", **auth_headers("owner")
    )
    assert response.status_code == 200
    # test_pg has no residents; only the victim tenant does.
    assert response.data["total_residents"] == 0


@pytest.mark.django_db
def test_report_rejects_foreign_pg_id(api_client, auth_headers, test_pg, victim_tenant):
    response = api_client.get(
        f"/api/analytics/reports/residents/?pg_id={victim_tenant['pg'].id}",
        **auth_headers("owner"),
    )
    assert response.status_code == 404


@pytest.mark.django_db
def test_staff_query_param_cannot_shift_scope(
    api_client, auth_headers, test_pg, victim_tenant
):
    """A chef stays pinned to their own property, foreign id or not.

    meal-prediction allows owner or chef only (manager gets 403 before any
    scoping runs), so the chef is the staff role that reaches this view.
    """
    response = api_client.get(
        f"/api/analytics/meal-prediction/?pg_id={victim_tenant['pg'].id}",
        **auth_headers("chef"),
    )
    assert response.status_code == 200
    # The victim's breakfast log must not leak into this count.
    assert response.data["breakfast_attendance"] == 0


@pytest.mark.django_db
def test_basic_owner_is_gated_out(api_client, db):
    """An owner with no Premium property gets 402, not an empty 200."""
    basic_owner = User.objects.create_user(
        username="basic_owner",
        email="basic@example.com",
        password="password123",
        role="OWNER",
    )
    PG.objects.create(name="Basic PG", address="Plain street", capacity=4, owner=basic_owner)

    response = api_client.get(
        "/api/analytics/export/?type=residents", **_headers(basic_owner)
    )

    assert response.status_code == 402


@pytest.mark.django_db
def test_owner_cannot_read_own_basic_property_through_premium_endpoint(
    api_client, db
):
    """Owned but not entitled: premium endpoints answer 402 for it (404 only
    when the property isn't theirs)."""
    owner = User.objects.create_user(
        username="mixed_owner",
        email="mixed@example.com",
        password="password123",
        role="OWNER",
    )
    basic_pg = PG.objects.create(
        name="Mixed Basic PG", address="Somewhere", capacity=4, owner=owner
    )

    response = api_client.get(
        f"/api/analytics/export/?type=residents&pg_id={basic_pg.id}",
        **_headers(owner),
    )

    assert response.status_code == 402
