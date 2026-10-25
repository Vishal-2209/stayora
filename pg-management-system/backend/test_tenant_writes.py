"""Tenant-FK write regressions (audit M1/M2).

Every create/update below used to take the payload's property reference on
trust: a resident in a foreign room, a room/menu/meal/grocery/inventory row
under a foreign property, meal attendance for another tenant's resident (or
for a roomless resident that belongs to no property at all). The shared
rule is ``core.plan.ensure_pg_in_scope``: owners write only into properties
they own, staff only into the one they are assigned to.
"""

from datetime import timedelta

import pytest
from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework_simplejwt.tokens import AccessToken

from inventory.models import InventoryItem
from meals.models import Meal, MealAttendance, Menu
from pgs.models import PG, Room
from residents.models import Resident

User = get_user_model()


@pytest.fixture
def victim(db):
    """A foreign tenant: property, room, resident."""
    owner = User.objects.create_user(
        username="vic_writes",
        email="vic_writes@example.com",
        password="password123",
        role="OWNER",
    )
    pg = PG.objects.create(name="Victim Writes PG", address="x", capacity=4, owner=owner)
    room = Room.objects.create(pg=pg, room_number="909", floor=1, capacity=2)
    resident = Resident.objects.create(
        name="Victim Resident", phone="9811111111", room=room
    )
    return {"owner": owner, "pg": pg, "room": room, "resident": resident}


def _headers(user):
    return {"HTTP_AUTHORIZATION": f"Bearer {AccessToken.for_user(user)}"}


@pytest.mark.django_db
def test_resident_cannot_be_filed_in_a_foreign_room(api_client, auth_headers, test_pg, victim):
    response = api_client.post(
        "/api/residents/",
        {"name": "Sneak In", "phone": "9800000000", "room": victim["room"].id},
        format="json",
        **auth_headers("owner"),
    )

    assert response.status_code == 400
    assert not Resident.objects.filter(name="Sneak In").exists()


@pytest.mark.django_db
def test_face_embedding_is_not_client_writable(api_client, auth_headers, test_pg):
    """Embeddings come from uploaded photos, processed server-side."""
    room = Room.objects.create(pg=test_pg, room_number="101", floor=1, capacity=2)
    response = api_client.post(
        "/api/residents/",
        {
            "name": "Embed Try",
            "phone": "9822222222",
            "room": room.id,
            "face_embedding": [0.1, 0.2, 0.3],
        },
        format="json",
        **auth_headers("owner"),
    )

    assert response.status_code == 201
    assert Resident.objects.get(name="Embed Try").face_embedding is None


@pytest.mark.django_db
def test_room_cannot_be_created_in_a_foreign_property(api_client, auth_headers, test_pg, victim):
    response = api_client.post(
        "/api/rooms/",
        {"pg": victim["pg"].id, "room_number": "777", "floor": 1, "capacity": 2},
        format="json",
        **auth_headers("owner"),
    )

    assert response.status_code == 400
    assert not Room.objects.filter(room_number="777").exists()


@pytest.mark.django_db
def test_inventory_item_cannot_target_a_foreign_property(api_client, auth_headers, test_pg, victim):
    response = api_client.post(
        "/api/inventory/items/",
        {
            "pg": victim["pg"].id,
            "name": "Sneak Rice",
            "current_stock": 1,
            "minimum_stock": 2,
            "unit": "kg",
        },
        format="json",
        **auth_headers("owner"),
    )

    assert response.status_code == 400
    assert not InventoryItem.objects.filter(name="Sneak Rice").exists()


@pytest.mark.django_db
def test_meal_cannot_target_a_foreign_property(api_client, auth_headers, test_pg, victim):
    response = api_client.post(
        "/api/meals/",
        {"pg": victim["pg"].id, "name": "Sneak Meal", "time_slot": "LUNCH"},
        format="json",
        **auth_headers("owner"),
    )

    assert response.status_code == 400
    assert not Meal.objects.filter(name="Sneak Meal").exists()


@pytest.mark.django_db
def test_menu_cannot_target_a_foreign_property(api_client, auth_headers, test_pg, victim):
    response = api_client.post(
        "/api/menus/",
        {
            "pg": victim["pg"].id,
            "meal_type": "BREAKFAST",
            "day_of_week": "MONDAY",
            "items": [{"item_name": "Idli"}],
        },
        format="json",
        **auth_headers("owner"),
    )

    assert response.status_code == 400
    assert not Menu.objects.filter(day_of_week="MONDAY", meal_type="BREAKFAST", pg=victim["pg"]).exists()


@pytest.mark.django_db
def test_grocery_cannot_target_a_foreign_property(api_client, auth_headers, test_pg, victim):
    response = api_client.post(
        "/api/inventory/grocery/",
        {
            "pg": victim["pg"].id,
            "name": "Sneak Onions",
            "quantity": 5,
            "unit": "kg",
            "minimum_stock": 1,
        },
        format="json",
        **auth_headers("owner"),
    )

    assert response.status_code == 400


@pytest.mark.django_db
def test_consumption_rule_requires_same_property(api_client, auth_headers, test_pg, test_users):
    """Both ends in scope but on two different properties would let one
    property's meals deduct another's stock."""
    second_pg = PG.objects.create(
        name="Second Own PG", address="y", capacity=4, owner=test_users["owner"]
    )
    meal = Meal.objects.create(pg=test_pg, name="Thali", time_slot="LUNCH")
    item = InventoryItem.objects.create(
        pg=second_pg, name="Rice", current_stock=5, minimum_stock=1, unit="kg"
    )

    response = api_client.post(
        "/api/inventory/rules/",
        {"meal": meal.id, "inventory_item": item.id, "quantity_per_person": 0.2},
        format="json",
        **auth_headers("owner"),
    )

    assert response.status_code == 400
    assert not meal.consumption_rules.exists()


@pytest.mark.django_db
def test_meal_attendance_rejects_a_foreign_resident(api_client, auth_headers, test_pg, victim):
    """The owner path used to skip the resident check entirely (M2)."""
    response = api_client.post(
        "/api/meal-attendance/",
        {
            "resident": victim["resident"].id,
            "meal_type": "BREAKFAST",
            "date": timezone.localdate().isoformat(),
        },
        format="json",
        **auth_headers("owner"),
    )

    assert response.status_code == 400
    assert not MealAttendance.objects.filter(resident=victim["resident"]).exists()


@pytest.mark.django_db
def test_meal_attendance_rejects_a_roomless_resident(api_client, auth_headers, test_pg):
    """The old ``value.room and ...`` guard waved roomless residents — who
    belong to no property — through for everyone (M2)."""
    orphan = Resident.objects.create(name="No Room", phone="9833333333", room=None)

    response = api_client.post(
        "/api/meal-attendance/",
        {
            "resident": orphan.id,
            "meal_type": "BREAKFAST",
            "date": timezone.localdate().isoformat(),
        },
        format="json",
        **auth_headers("owner"),
    )

    assert response.status_code == 400
    assert not MealAttendance.objects.filter(resident=orphan).exists()


@pytest.mark.django_db
def test_staff_meal_attendance_still_works_for_own_resident(api_client, auth_headers, test_pg, test_users):
    """The legitimate path — a manager logging their own property's resident."""
    room = Room.objects.create(pg=test_pg, room_number="210", floor=1, capacity=2)
    resident = Resident.objects.create(name="Own Res", phone="9844444444", room=room)

    response = api_client.post(
        "/api/meal-attendance/",
        {
            "resident": resident.id,
            "meal_type": "BREAKFAST",
            "date": (timezone.localdate() + timedelta(days=1)).isoformat(),
        },
        format="json",
        **auth_headers("manager"),
    )

    assert response.status_code == 201
