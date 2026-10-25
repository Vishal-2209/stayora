"""Ownership regressions for the property endpoints (audit H2).

``PG.owner`` used to be writable through ``fields = '__all__'``: any
signed-in account could re-file a property under any user id (handing data
to a foreign tenant or stripping it from its owner), and a manager could
create properties outright — with the payload choosing the owner.
"""

import pytest
from django.contrib.auth import get_user_model

from pgs.models import PG

User = get_user_model()


@pytest.fixture
def other_owner(db):
    return User.objects.create_user(
        username="other_owner",
        email="other@example.com",
        password="password123",
        role="OWNER",
    )


@pytest.mark.django_db
def test_owner_is_pinned_to_the_creator(api_client, auth_headers, test_users, other_owner):
    """A create payload carrying someone else's id must not stick."""
    payload = {
        "name": "Sneaky PG",
        "address": "1 Sneak Lane",
        "capacity": 5,
        "owner": other_owner.id,
    }
    response = api_client.post("/api/pgs/", payload, format="json", **auth_headers("owner"))

    assert response.status_code == 201
    pg = PG.objects.get(pk=response.data["id"])
    assert pg.owner_id == test_users["owner"].id


@pytest.mark.django_db
def test_owner_field_is_read_only_on_update(api_client, auth_headers, test_pg, test_users, other_owner):
    response = api_client.patch(
        f"/api/pgs/{test_pg.id}/",
        {"owner": other_owner.id},
        format="json",
        **auth_headers("owner"),
    )

    assert response.status_code == 200
    test_pg.refresh_from_db()
    assert test_pg.owner_id == test_users["owner"].id


@pytest.mark.django_db
def test_manager_cannot_create_properties(api_client, auth_headers, test_pg):
    """Managers operate the property they are assigned; they don't mint new
    ones (which the payload's owner field used to decide)."""
    response = api_client.post(
        "/api/pgs/",
        {"name": "Manager PG", "address": "2 Mgr Lane", "capacity": 5},
        format="json",
        **auth_headers("manager"),
    )

    assert response.status_code == 403
    assert not PG.objects.filter(name="Manager PG").exists()
